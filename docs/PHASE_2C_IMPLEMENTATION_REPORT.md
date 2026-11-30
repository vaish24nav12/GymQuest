# GymQuest — Phase 2C implementation report

Date: 2026-11-29

## What was implemented

- `docs/PHASE_2C_AUDIT.md` — audit of persistence, sync, API security, testing, a11y/perf, fitness safety.
- `src/app/api/saved-exercises/route.ts` — GET/POST for saved exercise ids with server-side auth, admin client, RLS-backed table, idempotent upsert/delete, zod validation, demo-mode 501.
- `src/lib/store.ts` — `toggleSavedExercise` now syncs to `/api/saved-exercises` when not in demo mode (fire-and-forget, local state preserved on failure).
- `src/lib/rate-limit.ts` — in-memory rate limiter + client key helper.
- `src/app/api/exercises/external/route.ts` — rate limited (30 req/min per IP).
- `playwright.config.ts` + `e2e/smoke.spec.ts` — Playwright config and smoke tests (home, exercises, detail, settings, auth).
- Dependency audit + docs.

## What was NOT implemented (and why)

- Full cloud persistence for workout sessions/preferences/achievements: schema tables exist but no endpoints; requires Supabase credentials and a sync design beyond this pass. Documented as remaining.
- Offline sync queue / conflict resolution: not implemented; tracked as a known gap.
- Rate limiting on all routes: only applied to the public exercises endpoint; others are auth-gated.
- Lighthouse/axe: not installed in this environment; documented as a manual step.
- Playwright browsers not installed; tests written but not executed. Run `npx playwright install` then `npx playwright test`.

## Remaining gaps

- Wire server endpoints for workout sessions, preferences, personal routines, exercise history.
- Implement offline sync queue with retry and conflict resolution.
- Add CSRF protection documentation and rate limiting to remaining endpoints.
- Run Lighthouse + axe and fix high-impact issues.
- Install Playwright browsers and run E2E suite.
- Dependency vulnerability remediation (see test report).
