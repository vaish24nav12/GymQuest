# GymQuest — Phase 2I audit (cloud synchronisation completion)

Date: 2026-12-01
Baseline commit: `bb2d1ccf03f40a0f42f476c8780676fe7a3f701c`

This audit inspects the code that exists at the baseline. It records what works, what is
only scaffolding, and the defects that block a complete data lifecycle. No code was changed
before this document was written.

## 1. Scope inspected

| Area | File |
| --- | --- |
| Zustand store, actions, persistence | `src/lib/store.ts` |
| Offline queue engine | `src/lib/offline-sync.ts` (+ tests) |
| Auth hydration effect | `src/components/app-shell.tsx` |
| Workout model / analytics | `src/lib/workouts.ts` |
| Session API | `src/app/api/workout-sessions/route.ts` |
| History API | `src/app/api/exercise-history/route.ts` |
| Saved exercises API | `src/app/api/saved-exercises/route.ts` |
| Preferences API | `src/app/api/preferences/route.ts` |
| Routines API | `src/app/api/routines/route.ts` |
| Schema / RLS | `supabase/schema.sql`, `supabase/migrations/phase2.sql` |
| Auth routing | `src/proxy.ts`, `src/app/auth/page.tsx` |
| E2E | `playwright.config.ts`, `e2e/smoke.spec.ts` |
| Phase 2A–2H reports | `docs/PHASE_2*` |

## 2. What is genuinely implemented

- Supabase SSR client + proxy redirect; demo mode when env vars are absent.
- Server routes for saved exercises, preferences, routines, workout sessions, exercise history.
- Every route authenticates with `supabase.auth.getUser()` and scopes by `user.id`.
- RLS is enabled on `saved_exercises`, `exercise_history`, `personal_routines`, `sync_state`
  with `user_id = auth.uid()` policies (migration `phase2.sql`).
- Offline queue with IndexedDB → localStorage fallback, dedupe, `online` listener, initial drain.
- Saved exercises are queued and retried.
- `hydrateFromCloud()` exists and restores saved exercises and preferences.

## 3. Defects found (these are the real Phase 2I gaps)

### 3.1 Workout set data is never persisted — **critical**
`activity_sessions` (`supabase/schema.sql:142`) has **no column for sets**. The session POST
validates `sets` with zod and then inserts only title/type/duration/timestamps/source/note
(`workout-sessions/route.ts:66-79`). Every logged set is discarded server-side. Cloud hydration
of sessions is therefore impossible today; only an empty shell of the session would return.

### 3.2 No stable client identity on server rows — **critical**
Sessions are keyed by a server-generated `uuid`. Idempotency is guessed from
`title + started_at` (`workout-sessions/route.ts:57-64`). Any title change, clock skew or retry
after a partial failure creates a duplicate. `exercise_history` has no client id at all and
uses the `note` text column to smuggle the session id (`exercise-history/route.ts:50,64`).
There is no `unique(user_id, client_id)` constraint to make retries safe.

### 3.3 Exercise history writes can duplicate on retry — **high**
History idempotency only runs when `sessionId` is present, looks up by
`exercise_id + note`, and `.maybeSingle()` throws if two rows already match. A retried op that
raced the first write inserts a second row. `performed_at` is never supplied by the client, so
restored history is ordered by server receipt time, not workout time.

### 3.4 No pagination on any GET — **high**
`workout-sessions` and `exercise-history` hard-cap at 200 rows with no offset/cursor
(`route.ts:38`, `route.ts:24`). Routines and saved exercises return everything. A user with
more than 200 sessions silently loses history on a new device.

### 3.5 Hydration does not touch the categories that matter — **critical**
`hydrateFromCloud()` (store.ts:741) fetches saved exercises, preferences and routines only.
The routines branch computes `cloudIds`/`localOnly` and then returns the state unchanged
(store.ts:777-780) — it is dead code. Workout sessions and exercise history are never read.
There is no pending-operation awareness, no merge rule, no idempotency guard, and it re-runs
on every AppShell mount.

### 3.6 The authenticated user id is never stored — **critical**
The auth page calls `useGymStore.setState({ isAuthenticated: true, isDemo: false })`
(`auth/page.tsx:38`) but leaves `user.id = "demo-user"`. Every queue operation for every real
account is tagged `demo-user`. Account switching therefore cannot be enforced from the queue,
and `clearQueue()` on logout was the only (destructive) mitigation.

### 3.7 Queue execution is not account-scoped — **critical**
`processQueue()` executes every operation it is handed. There is no filter on
`op.userId`. Combined with 3.6, User A's queued ops can be POSTed under User B's cookie
session. `createOperation(..., userId = "anonymous")` silently defaults to a shared bucket.

### 3.8 Logout deletes unsynchronised work — **critical**
`signOut()` calls `clearQueue()` (store.ts:357-363). A user who logs out while offline loses
every queued workout permanently. The brief explicitly forbids this.

### 3.9 Bounded backoff is computed but never used — **medium**
`backoffDelay()` exists and is tested, but `processQueue()` retries immediately. There is no
`nextAttemptAt`, so a flaky network hammers the API. Operations that reach `MAX_ATTEMPTS` are
kept but never reset, and nothing in the UI or store exposes them; they are unrecoverable in
practice.

### 3.10 Dedupe collapses distinct sets — **high**
`dedupeQueue` keys exercise-history ops by `userId:exerciseId:sessionId`. Two different sets
of the same exercise in one session collapse into one operation, so a workout is partially
lost before it ever reaches the network.

### 3.11 Preferences and routines bypass the queue — **high**
`updatePreferences` and `savePlan` still `void fetch(...)` (store.ts:518, 563). Changes made
offline are lost. They are also the two categories the coverage matrix needs to prove.

### 3.12 Routine writes fail validation — **high**
`savePlan` sends the client plan id (e.g. `strength-foundation`) but the routines POST schema
requires `z.string().uuid()` (`routines/route.ts:6`). Every non-UUID custom plan is rejected
with 400. There is also no delete path from the store and no tombstone, so a routine deleted
on one device can be resurrected by hydration on another.

### 3.13 No sync status surface — **medium**
The store exposes no pending/failed counts, no last-sync time, no retry action. The brief
requires retry exhaustion to be visible and recoverable.

### 3.14 Security review notes
- Reads and writes use the **service-role** client with a mandatory `.eq("user_id", user.id)`.
  RLS is therefore not the enforcement layer on these paths. This is acceptable while the
  filter is unconditional and the client is server-only, but it must be reviewed on every
  change; a defence-in-depth refactor is a later milestone.
- No route accepts a client-supplied `user_id`.
- `createAdminClient` is imported only from `server-only` modules. No service key reaches the
  browser.
- No live RLS test is possible: no Supabase credentials exist in this environment.

### 3.15 Verification tooling
- Playwright config and 5 smoke tests exist; browsers are not installed.
- axe and Lighthouse are not installed.

## 4. Phase 2I plan

1. **Schema** (`supabase/migrations/phase2i.sql`): add `sets jsonb`, `client_id`, `updated_at`
   to `activity_sessions`; `client_id`, `session_id`, `updated_at` to `exercise_history`;
   `client_id`, `deleted_at` to `personal_routines`; unique partial indexes for idempotency.
2. **API**: persist sets, idempotent by `(user_id, client_id)`, paginate every list, accept
   client timestamps, soft-delete routines, validate the full set shape.
3. **Pure merge module** (`src/lib/sync-merge.ts`): row → domain mapping, pending-aware merge,
   dedupe, history reconstruction, pagination helpers. Unit-testable without a browser.
4. **Queue engine**: account-scoped processing, parked operations for other accounts,
   anonymous quarantine, real `nextAttemptAt` backoff, failure reset, queue statistics.
5. **Store**: real auth identity, full `hydrateFromCloud()` with per-category partial failure
   isolation, pending-operation protection, preferences/routines through the queue, sync
   status state and retry action, safe sign-out that parks rather than deletes.
6. **UI**: a compact sync-status row in Settings → Account with a retry control.
7. **Tests**: merge/conflict, hydration merge, pending preservation, duplicate prevention,
   pagination, account switching, logout parking, retry exhaustion.
8. **Reports**: implementation, conflict resolution, test, security, accessibility,
   performance.
9. **Gates**: typecheck, test, build, audit, `git diff --check`, secret scan, commit, push,
   remote verification. Attempt Playwright install and run; report honestly if blocked.

## 5. Constraints and honest limits

- No Supabase URL/key and no service-role key are present. Live RLS, live multi-account and
  true cross-device tests cannot run here. They are specified as mocks and documented as blocked.
- Browser binaries are absent; `npx playwright test` will be attempted and reported exactly.
- The Editorial Athlete design system, navigation, themes and existing components are preserved.
