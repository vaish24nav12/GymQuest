# GymQuest — Phase 2H audit (cloud data restoration & reliable sync)

Date: 2026-11-29

## 1. What is already implemented

- Cloud endpoints: workout-sessions, preferences, routines, exercise-history, saved-exercises (all with auth + zod + RLS).
- Offline sync engine: IndexedDB + localStorage, queue, dedupe, backoff, reconnection drain, user-scoped operations.
- Store: saved-exercises sync (queued), preferences sync (fire-and-forget), routines sync (fire-and-forget), workout-sessions + exercise-history (fire-and-forget).
- Auth: Supabase SSR + proxy redirect; demo mode.
- Tests: 16 vitest files / 97 tests. Playwright config + 5 smoke tests (not executed).
- CI: GitHub Actions.

## 2. What remains disconnected

1. **Workout sessions & exercise history** use fire-and-forget (not queued). Need to integrate into offline queue.
2. **Cloud data restoration**: No GET-based hydration after login. Store only writes; never reads cloud data.
3. **Account isolation**: Logout doesn't clear queue or local state; anonymous ops could leak.
4. **Conflict resolution**: No server-newer-wins logic.
5. **Playwright E2E**: Not executed.
6. **Lighthouse/axe**: Not run.

## 3. Plan

Stage A: Audit doc (this file).
Stage B: Add queue operation types for workout-session and exercise-history; wire logSet to queue.
Stage C: Implement cloud hydration (fetch on auth, merge into store).
Stage D: Account isolation (clear queue on logout, skip anonymous ops when auth).
Stage E: Tests (queue, hydration, isolation).
Stage F: Run typecheck/test/build/audit.
Stage G: Reports.
Stage H: Commit + push.

## 4. Constraints

- No Supabase credentials → cloud calls return demo-mode responses; integration is code-level.
- Playwright browsers not installed → E2E written but not executed.
- Lighthouse/axe not installed → documented as manual.
PY