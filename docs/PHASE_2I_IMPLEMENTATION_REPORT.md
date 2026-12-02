# GymQuest — Phase 2I implementation report

Date: 2026-12-01
Baseline commit: `bb2d1ccf03f40a0f42f476c8780676fe7a3f701c`

Phase 2I completes the cloud synchronisation lifecycle that Phase 2H began. It follows
the audit in `docs/PHASE_2I_AUDIT.md`; the conflict policy is written down in
`docs/PHASE_2I_CONFLICT_RESOLUTION.md`.

## 1. Summary of changes

| # | Audit defect | Resolution |
| --- | --- | --- |
| 3.1 | Sets discarded server-side | `activity_sessions.sets jsonb` + full set validation and persistence |
| 3.2 | No stable client identity | `client_id` columns and unique partial indexes on sessions, history, routines |
| 3.3 | History duplicates on retry | idempotent by `(user_id, client_id)`, client `performed_at` |
| 3.4 | No pagination | `limit`/`offset` + `nextOffset` on sessions and history; client pages with a hard bound |
| 3.5 | Hydration skipped sessions/history | full hydration with `sync-merge.ts`, pending awareness, partial-failure isolation |
| 3.6 | Real user id never stored | `setAuthUser()` from the live Supabase session; placeholder ids never sync |
| 3.7 | Queue not account-scoped | `processQueue(..., { userId })`; foreign operations parked, anonymous quarantined |
| 3.8 | Logout deleted queued work | sign-out parks the queue; explicit `clearQueue` only for an intentional wipe |
| 3.9 | Backoff unused, failures unrecoverable | `nextAttemptAt`, `MAX_ATTEMPTS`, `queueStats`, `retryFailedOperations` |
| 3.10 | Dedupe collapsed sets | history operations keyed per set client id |
| 3.11 | Preferences/routines bypassed the queue | both go through the durable queue now |
| 3.12 | Routine writes rejected, no delete | client-id strings accepted, soft delete with tombstones |
| 3.13 | No sync surface | persisted `sync` state + Settings → Cloud sync card with retry controls |

## 2. Schema

`supabase/migrations/phase2i.sql` (new, idempotent):

- `activity_sessions`: `sets jsonb not null default '[]'`, `client_id text`,
  `updated_at timestamptz`; unique `(user_id, client_id)` and `(user_id, updated_at desc)`.
- `exercise_history`: `client_id text`, `session_id text`, `updated_at`; unique
  `(user_id, client_id)`; `(user_id, performed_at desc)`.
- `personal_routines`: `client_id text`, `deleted_at timestamptz`; unique
  `(user_id, client_id)`.
- Legacy history session ids copied from `note` once.
- Theme check relaxed to `light/dark/system/midnight/aurora/ember`.

`scripts/apply-schema.mjs` now applies `schema.sql` followed by every
`supabase/migrations/*.sql` in filename order, so `pnpm setup:db` installs the new
migration too.

## 3. API

- `POST /api/workout-sessions` accepts `clientId` + the full set shape (`id`, exercise,
  reps, weight, rest, `completedAt`), inserts `sets`, and on a retry unions new sets into
  the existing row. `GET` is paginated (`limit` default 200, max 500) and returns
  `nextOffset`.
- `POST /api/exercise-history` accepts `clientId`, `sessionId`, `performedAt`, `note`;
  idempotent by client id with a legacy `(exercise, session)` fallback. `GET` is paginated
  and supports `exerciseId` / `since`.
- `POST /api/routines` accepts a string `clientId` (no longer UUID-only), clears
  `deleted_at` on re-save, and updates only rows owned by the caller. `DELETE` performs the
  soft delete via `id` or `clientId`. `GET` returns tombstones and revisions.
- `POST /api/preferences` now also accepts `notifications`, `privacy` and
  `accessibilityNeeds`.
- Every route still authenticates with `supabase.auth.getUser()` and filters by
  `user.id`; no route accepts a user id from the client.

## 4. Merge layer

New `src/lib/sync-merge.ts` is pure (no React, fetch or browser APIs):

- `pendingKeysFromQueue` — records currently protected by queued operations, per account.
- `sessionFromRow` / `stableId` — row → `WorkoutSession`, `client_id || id`.
- `mergeSessions` / `mergeSessionSets` — union of sets by id, earliest start, latest end.
- `sessionsFromHistory` — rebuilds sessions for legacy history, skipping sessions that
  already contain sets.
- `mergeSavedExercises`, `mergePreferences`, `mergeRoutines` — the rules documented in the
  conflict resolution report.

## 5. Queue engine

`src/lib/offline-sync.ts` keeps its public shape but now:

- requires an owner: `createOperation` etc. no longer default to `"anonymous"`;
- stores `nextAttemptAt` and honours it, with exponential backoff 1s → 30s;
- executes only the active account's operations and parks the rest;
- quarantines ownerless rows (`normalizeQueue`) instead of dropping or running them;
- exposes `queueStats`, `operationsForUser`, `retryFailedOperations`;
- dedupes history by set client id and routines/preferences by account;
- sends `DELETE` for routine tombstones.

## 6. Store and UI

`src/lib/store.ts`:

- persisted `sync` state (`status`, `pending`, `failed`, `parked`, `blocked`,
  `lastSyncedAt`, `lastError`, `hydrating`, `hydratedFor`);
- `setAuthUser`, `refreshSync`, `flushQueue`, `retryFailedSync`;
- full `hydrateFromCloud({ force? })`: drains first, builds pending keys, fetches saved
  exercises, preferences, routines, sessions and history independently, merges, records
  per-category errors, only marks `hydratedFor` when clean;
- preferences, privacy, notification prefs and routines are queued (merged patches);
- `logSet` queues the session plus one operation per set with stable ids;
- `signOut` parks the queue (no `clearQueue`), clears account UI state, and best-effort
  signs out of Supabase;
- `removePlan` writes a routine tombstone.

`src/components/app-shell.tsx` resolves the real Supabase user on mount, subscribes to
`SIGNED_OUT` (session expiry), hydrates once per identity, and signs out locally when no
live session exists. `src/app/settings/page.tsx` gains a Cloud sync card: status, waiting,
failed, parked-for-another-account and unowned counts, last restore time, last error, and
Sync now / Restore from cloud / Retry failed controls.

## 7. Tests and tooling

- `src/lib/sync-merge.test.ts` (30 tests): row mapping, set union, idempotent hydration,
  pending preservation, history reconstruction, saved/preferences/routines merges,
  tombstones, pending key extraction.
- `src/lib/offline-sync.test.ts` (28 tests): owner scoping, anonymous quarantine, backoff
  windows, exhausted operations, offline, dedupe per set, executor errors, statistics,
  DELETE tombstone, diagnostics.
- `e2e/smoke.spec.ts` extended from 5 to 12 tests: local persistence of history and
  routines, cloud hydration requests, successful upload, failed upload queueing, sign-out
  parking, account switching isolation, retry after backoff.

## 8. Behaviour changes worth knowing

- A signed-in user whose Supabase session has expired is returned to the login gate rather
  than left on stale data.
- Sync does not run while the identity is still the `demo-user` placeholder; the status is
  reported as `blocked` instead.
- Hydration no longer overwrites local data when its own fetch fails; the category is
  retried on the next mount or via **Restore from cloud**.

## 9. Deliberately unchanged

- Editorial Athlete design tokens, 5-area navigation, themes and all existing components.
- Demo Mode bypasses every cloud call.
- Service-role reads/writes remain scoped by `user_id`; moving these paths onto the
  user-scoped client is a later defence-in-depth milestone.
- No new dependency was added.
