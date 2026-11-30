# GymQuest — Phase 2G audit (complete data sync & production readiness)

Date: 2026-11-29

## 1. What is already implemented

- Cloud endpoints (Phase 2E): `/api/workout-sessions`, `/api/preferences`, `/api/routines`, `/api/exercise-history`, `/api/saved-exercises` — all with server-side auth, zod, RLS.
- Offline sync engine (`src/lib/offline-sync.ts`): IndexedDB + localStorage fallback, queue, dedupe, backoff, reconnection drain. User-scoped operations (userId field).
- Store: saved-exercises sync (queue), preferences sync (fire-and-forget), routines sync (fire-and-forget).
- Auth: Supabase SSR + proxy redirect; demo mode.
- Tests: 16 vitest files / 97 tests. Playwright config + 5 smoke tests (not executed — browsers not installed).
- CI: GitHub Actions.

## 2. What remains disconnected

1. **Workout sessions**: `logSet` does NOT call `/api/workout-sessions`. Sessions are local-only.
2. **Exercise history**: No store call to `/api/exercise-history`. Local-only.
3. **Anonymous operations**: `createOperation` defaults userId to "anonymous". These could be uploaded under a logged-in user if queue isn't cleared on logout. Need to fix: clear queue on logout or skip anonymous ops when authenticated.
4. **Account switching**: No queue isolation by session; logout doesn't clear pending ops.
5. **Expired sessions**: Sync executor returns "unauthenticated" but doesn't handle re-auth.
6. **Playwright E2E**: Not executed (browsers not installed).
7. **Lighthouse/axe**: Not run.

## 3. Architectural risks

- Anonymous ops in queue could be uploaded under wrong user if not cleared.
- Workout session sync not wired → data loss on device switch.
- Exercise history sync not wired → analytics incomplete across devices.
- No conflict resolution for preferences (last-write-wins, no versioning).

## 4. Required changes

Stage A: Audit doc (this file).
Stage B: Wire workout session sync (logSet → queue → /api/workout-sessions).
Stage C: Wire exercise history sync.
Stage D: Fix anonymous operation safety (clear queue on logout, skip anonymous ops when auth).
Stage E: Add tests for new sync + account isolation.
Stage F: Run typecheck/test/build/audit.
Stage G: Create reports.
Stage H: Commit + push.

## 5. Constraints

- No Supabase credentials → cloud calls return demo-mode responses; integration is code-level.
- Playwright browsers not installed → E2E written but not executed.
- Lighthouse/axe not installed → documented as manual.
PY