# GymQuest — Phase 2C audit (production readiness)

Date: 2026-11-29

## 1. What was inspected

- `AGENTS.md`, `docs/PHASE_2_AUDIT.md`, `docs/PHASE_2_COMPLETION_REPORT.md`
- `supabase/schema.sql`, `supabase/migrations/phase2.sql`
- `src/lib/store.ts`, `src/lib/supabase/{client,server}.ts`, `src/proxy.ts`
- All `src/app/api/*` route handlers
- `package.json` (scripts, deps), `src/lib/*` tests

## 2. Findings

### Cloud persistence
- Tables exist for saved_exercises, exercise_history, personal_routines, sync_state (migration phase2.sql) but **no server endpoints** consume them. Saved exercises live only in Zustand/localStorage.
- Workout sessions, user preferences, achievements are local-only.
- RLS policies are defined but untested end-to-end.

### Synchronization
- No pending-change tracking, no retry, no conflict resolution, no sync state in UI.
- Store uses `skipHydration` + persist v2; no cloud sync hook.

### API security
- Input validation via zod on most routes. `/api/exercises/external` is public (acceptable for open data) but has no rate limiting.
- No CSRF protection (not strictly needed for JSON APIs with cookie auth + same-origin, but should be documented).
- No rate limiting anywhere.
- `/api/checkout` and `/api/portal` fall back to `DEMO_CHECKOUT_USER_ID` — convenient but risky if left enabled in production; should be gated to demo mode only.
- `/api/xp/award` validates server-side via RPC — good.
- Error messages sometimes leak detail (`detail: error.message`) — acceptable but could be sanitized.
- No dependency vulnerability scan run.

### Testing
- 15 vitest files / 86 tests (unit). No Playwright E2E tests configured (no @playwright/test dependency, no playwright.config).
- No Lighthouse/axe run.

### Accessibility / performance
- Design system has focus rings, reduced-motion, semantic HTML. Not audited with axe/Lighthouse.
- Images: exercise images are static JPGs, not optimized via next/image everywhere.
- No lazy-loading audit.

### Fitness safety
- Copy generally avoids body-shaming. No extreme challenges found. Recommendation engine avoids pain. No changes needed beyond review.

## 3. Priorities

1. High: saved-exercise persistence endpoint + wire store to sync when authenticated (with demo isolation).
2. High: rate limiting on public/abuse-prone endpoints (in-memory, documented as not production-grade).
3. Medium: Playwright config + smoke E2E tests for critical journeys.
4. Medium: dependency audit (`pnpm audit`).
5. Low: axe/Lighthouse manual run documented (tooling not installed in env).

## 4. Proposed implementation plan

Stage A: Audit doc (this file).
Stage B: Saved-exercise persistence API + store sync hook (demo-isolated).
Stage C: Rate limiting utility + apply to public endpoints.
Stage D: Playwright setup + smoke E2E tests.
Stage E: Dependency audit + docs.
Stage F: Accessibility/performance notes + fitness safety review.
Stage G: Docs (PHASE_2C_IMPLEMENTATION_REPORT, PHASE_2C_TEST_REPORT).
Stage H: Validation + GitHub sync.

## 5. Known constraints

- No external credentials configured (Demo Mode). Cloud persistence cannot be fully verified without Supabase.
- Playwright browsers may not be installed; tests will be written but may need `npx playwright install` by the user.
- Lighthouse/axe not installed; documented as manual step.
PY