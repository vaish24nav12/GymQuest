# GymQuest — Phase 2D audit (production verification & data integrity)

Date: 2026-11-29

## 1. Existing implementation (confirmed)

- Next.js 16.4.6 (Turbopack), React 19, TS 5.9.3, Tailwind 4, Zustand 5, Zod, Supabase SSR, Stripe, Recharts, Framer Motion.
- 17 routes + 11 API handlers. Supabase schema with RLS + reward RPCs. Phase 2 migration adds saved_exercises/exercise_history/personal_routines/sync_state.
- Auth: Supabase SSR + proxy redirect; demo mode fallback. Auth page exists.
- Persistence: Zustand + localStorage (key `gymquest-demo-v1`, v2 migrate). Cloud sync only for saved exercises (Phase 2C).
- Rate limiter: in-memory (single instance only).
- Tests: 15 vitest files / 86 tests. Playwright config + 5 smoke tests written but not executed (browsers not installed).
- CI: GitHub Actions (typecheck, test, build). No Lighthouse/axe.

## 2. Confirmed problems

1. **Offline sync absent.** No queue, retry, conflict resolution. Local data can be lost on reload if not persisted (Zustand persist covers reload, but cross-device sync is absent).
2. **Rate limiter not distributed.** In-memory counters don't share across serverless instances. Documented as single-instance only.
3. **Playwright not executed.** Browsers not installed in this environment.
4. **Lighthouse/axe not run.** Tooling not installed.
5. **Cloud persistence partial.** Only saved exercises have a server endpoint; workout sessions/preferences/achievements/personal routines are local-only.
6. **No CSRF tokens.** JSON APIs with cookie auth + same-origin; acceptable but documented.
7. **`/api/checkout` and `/api/portal` demo fallback** via `DEMO_CHECKOUT_USER_ID` env — convenient but must be disabled in production (documented).
8. **Error messages leak `detail: error.message`** in some routes — minor.

## 3. Security weaknesses (confirmed)

- No rate limiting on most endpoints (only `/api/exercises/external`).
- No CSRF protection (mitigated by same-origin + cookie auth, but not explicit).
- Demo fallback can be misused if env left set in production.
- No dependency vulnerabilities (pnpm audit clean).
- RLS policies exist but not live-tested (no Supabase credentials in this env).

## 4. Data consistency issues

- `user_preferences.theme` DB constraint allows legacy values; app uses light/dark/system. Migration relaxed constraint but didn't migrate rows.
- Two exercise datasets (src/lib/exercise-data.json vs src/data/exercises.json) — unified at runtime via the richer one, but the simpler file still exists and is unused. Could be removed to avoid confusion (low priority).
- Saved exercise sync is fire-and-forget; failures are silently swallowed (logged to console only).

## 5. Missing tests

- No E2E tests executed.
- No integration tests for saved-exercise API (auth, ownership, validation).
- No tests for rate limiter.
- No tests for offline sync (none implemented).
- No accessibility/performance tests.

## 6. Deployment concerns

- Supabase/Stripe/OpenAI credentials not configured in this environment (Demo Mode).
- Playwright browsers not installed.
- Lighthouse/axe not installed.
- `pnpm audit` clean.

## 7. Existing functionality that should NOT be changed

- Editorial Athlete design system (light/dark/system).
- 5-area navigation.
- Game/XP/achievement engine.
- Exercise catalogue + picker + detail.
- Auth flow + demo mode.
- RLS + reward RPCs.

## 8. Recommended implementation order

1. Offline sync engine (IndexedDB + queue + retry + conflict resolution) — scoped to saved exercises first.
2. Distributed rate limiting design doc + Upstash adapter (optional, env-gated).
3. RLS verification tests (static + documented live test plan).
4. Security hardening (sanitize error messages, gate demo fallback).
5. Run pnpm audit, typecheck, tests, build.
6. Create docs (implementation, test, security, performance).
7. GitHub sync.

## 9. Potential risks (not confirmed)

- Multi-device conflict resolution not defined (will design now).
- IndexedDB availability in all target browsers (fallback to localStorage).
- Rate-limit storage outages (graceful degradation to allow).
PY