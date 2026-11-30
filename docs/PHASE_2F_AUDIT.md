# GymQuest — Phase 2F audit (cloud integration & E2E verification)

Date: 2026-11-29

## 1. What is already implemented

- Cloud endpoints (Phase 2E): `/api/workout-sessions`, `/api/preferences`, `/api/routines`, `/api/exercise-history`, `/api/saved-exercises` — all with server-side auth, zod validation, RLS-scoped writes.
- Offline sync engine (`src/lib/offline-sync.ts`): IndexedDB + localStorage fallback, queue, dedupe, backoff, reconnection drain.
- Store: saved-exercise toggle syncs to cloud (fire-and-forget queue). Preferences/routines/workout-sessions are local-only.
- Auth: Supabase SSR + proxy redirect; demo mode.
- Tests: 16 vitest files / 97 tests. Playwright config + 5 smoke tests written (not executed — browsers not installed).
- CI: GitHub Actions (typecheck, test, build).

## 2. What genuinely remains (to integrate)

1. Wire `updatePreferences` → POST `/api/preferences` (cloud sync).
2. Wire personal routines (`savePlan`/`setActivePlan`) → `/api/routines`.
3. Wire workout sessions (`logSet` completion) → `/api/workout-sessions`.
4. User-specific queue isolation (queue currently global; needs user id scoping).
5. Conflict resolution (server-newer wins) — not implemented.
6. Playwright browsers not installed; E2E not executed.
7. Lighthouse/axe not run.

## 3. Implementation plan

Stage A: Audit doc (this file).
Stage B: User-specific queue isolation in offline-sync.
Stage C: Wire preferences sync to store.
Stage D: Wire routines sync to store.
Stage E: Add tests for new sync behaviour.
Stage F: Run typecheck/test/build/audit.
Stage G: Create reports.
Stage H: Commit + push.

## 4. Constraints

- No Supabase credentials in this env → cloud calls return demo-mode responses; integration is code-level, live verification blocked.
- Playwright browsers not installed → E2E written but not executed.
- Lighthouse/axe not installed → documented as manual.
PY