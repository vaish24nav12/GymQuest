# GymQuest — Phase 2I conflict resolution

Date: 2026-12-01

This document defines how local state and cloud state are reconciled. The rules are
implemented in `src/lib/sync-merge.ts` (pure functions, unit-tested in
`src/lib/sync-merge.test.ts`) and applied by `hydrateFromCloud()` in `src/lib/store.ts`.

## 1. Identity

Every client-created record carries a **stable client id** before it ever reaches the
network:

| Record | Client id | Stored as |
| --- | --- | --- |
| Workout session | `live-…` (from `logSet`) | `activity_sessions.client_id` |
| Exercise set / history row | the `WorkoutSet.id` | `exercise_history.client_id` |
| Personal routine | the plan id (`custom-…`, `strength-foundation`, …) | `personal_routines.client_id` |
| Saved exercise | the exercise id | `saved_exercises.exercise_id` |

`client_id` is a free string, not a UUID, so prebuilt plan ids such as
`strength-foundation` are valid. The unique partial indexes
`(user_id, client_id) where client_id is not null` make a retried write idempotent.

During hydration the domain id is `client_id || id`. A row that predates `client_id`
keeps its server UUID; it is still merged, never duplicated on this device because the
id is stable for that row.

## 2. Pending operations always win

`pendingKeysFromQueue(queue, userId)` collects every record touched by an operation that
belongs to the active account and has not completed. Hydration then refuses to overwrite
those records:

- a session/client id in `pending.sessions` is skipped entirely;
- a set/client id in `pending.history` is skipped by the same session-level protection;
- a saved exercise id in `pending.saved` keeps the local value;
- a routine id in `pending.routines` keeps the local value, even against a tombstone;
- any `save-preference` operation makes the whole local preference object win.

This is why the queue is drained *before* hydration: completed work is already on the
server, so the snapshot reflects it and the pending set is smaller.

## 3. Rules per category

### Saved exercises

The cloud set is authoritative **except** for ids with a queued toggle. The merged set is
`cloud \ pending ∪ local ∩ pending`. Removal is expressed by the queued `unsave-exercise`
operation; the server performs a hard delete for that single id. No tombstone is needed
because the toggle operation itself is the intent.

### Preferences

Preferences are single-row per user. If a local write is queued, the local object wins
whole. Otherwise the server value is applied field by field onto the local object, so a
field the server has never stored keeps the local default. Unknown theme strings are
ignored (the store only accepts `light`, `dark`, `system`).

### Personal routines

Routines are mutable documents with an `updated_at` revision:

1. A pending local write wins.
2. Otherwise, if the cloud `updated_at` is newer than the local `updatedAt`, the cloud
   version replaces the local one.
3. If the local version is newer (or the cloud row has no timestamp), the local version is
   kept.
4. Local-only routines (prebuilt plans, offline drafts) are always kept — hydration never
   deletes a plan just because the cloud does not know it.

Deletion uses a **tombstone**: `personal_routines.deleted_at`. Hydration removes a local
routine when the cloud row is tombstoned, unless a local write is pending. The store also
keeps `deletedRoutineIds` so a locally deleted routine is not resurrected by a stale
server row. `POST` clears `deleted_at` (an explicit re-save restores the routine);
`DELETE /api/routines?clientId=…` sets it.

### Workout sessions and sets

Sessions are append-only. Merging is a **union by set id**, not last-write-wins:

- the local and cloud set arrays are indexed by set id;
- on a clash the cloud set wins (it has been through validation);
- the union is sorted by `completedAt`;
- the session keeps the earliest start and the latest end.

Therefore a retry that arrives after the session row was first written *extends* the row
instead of replacing it or duplicating it. Repeated hydration is idempotent: merging the
same cloud snapshot twice produces the same set list.

### Exercise history

History rows are immutable. Rows are written once per set with their own client id and
`performed_at`, so ordering is the workout time, not the server receipt time. A retry is
rejected as a duplicate by `(user_id, client_id)`.

Legacy rows had no `client_id` and smuggled the session id in `note`. The migration copies
`note → session_id` once. During hydration, history rows belonging to a session that has
**no stored sets** are reconstructed into a session (grouped by `session_id`, ordered by
`performed_at`). Sessions that already have sets are skipped so the same data is never
counted twice. Because the reconstructed sets are keyed by history client id, merging them
into an existing empty session is safe and idempotent on every later hydration.

## 4. Duplicate requests

| Path | Guard |
| --- | --- |
| `POST /api/workout-sessions` | lookup by `(user_id, client_id)`; if found, union incoming sets by id and update `ended_at`; otherwise insert |
| `POST /api/exercise-history` | lookup by `(user_id, client_id)`; legacy fallback `(user_id, exercise_id, session_id)` |
| `POST /api/routines` | lookup by `(user_id, client_id)`, then update; `id` path is ownership-checked |
| `POST /api/saved-exercises` | `upsert(onConflict: user_id, exercise_id)` / delete |

Every guard is scoped by `user_id`; no route accepts a client-supplied user id.

## 5. Account isolation

The queue operation records `userId` at creation. `processQueue(queue, executor, …,
{ userId })`:

- executes only operations whose `userId` equals the active account;
- leaves operations for other accounts **parked**, untouched, with their attempt counters
  and backoff intact;
- refuses to run anything when no account is resolved (status `blocked`);
- never executes operations owned by the anonymous quarantine bucket.

Sign-out does **not** clear the queue. It clears account-specific UI state and leaves the
durable queue in place, parked for the account that created it. Hydration for a different
account therefore cannot execute the previous account's work.

## 6. Partial failures

Hydration fetches each category independently and records a per-category error string. A
failed fetch leaves that category's local data untouched; successful categories are still
applied. `sync.hydratedFor` is only set when every category succeeded, so a later mount
retries the missing ones. `sync.lastError` exposes the failure to Settings.

## 7. Known limits

- Conflicts are resolved per record, not per field, for routines and preferences. There is
  no vector clock; the design assumes a small number of devices per account and a
  last-writer-wins outcome is acceptable once no operation is pending.
- Timestamps are client-supplied for `started_at`, `performed_at` and `updated_at`. A
  device with a badly skewed clock can win a routine conflict. Session data is unaffected
  because it is append-only.
- Two devices editing the same routine simultaneously converge to the newer `updated_at`;
  the losing edit is not preserved as a separate revision.
- Live multi-device testing requires a Supabase project. It is specified in the test report
  as blocked, not claimed as passed.
