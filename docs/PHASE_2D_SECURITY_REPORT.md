# GymQuest — Phase 2D security report

Date: 2026-11-29

## Audit scope

- Authentication and session handling (Supabase SSR + proxy).
- Server-side authorization (getUser on every protected route).
- RLS policies (schema.sql + migration phase2.sql).
- Input validation (zod on all POST routes).
- Rate limiting (in-memory, applied to /api/exercises/external).
- Secret handling (.env.local gitignored, .env.example placeholders).
- CSRF (JSON APIs with cookie auth + same-origin; no explicit tokens).
- Dependency audit (pnpm audit: no known vulnerabilities).

## Findings and actions

1. **Rate limiting**: in-memory limiter added to public endpoint. Distributed limiter (Redis) not implemented — documented as single-instance only. For multi-instance deployments, replace `src/lib/rate-limit.ts` with a shared store.
2. **Demo fallback**: `/api/checkout` and `/api/portal` fall back to `DEMO_CHECKOUT_USER_ID`. Must be unset in production. Documented in REAL_SERVICES.md.
3. **Error detail leakage**: some routes return `detail: error.message`. Acceptable for debugging; recommend sanitizing in production.
4. **CSRF**: mitigated by same-origin + cookie auth. No explicit tokens. Acceptable for current architecture.
5. **RLS**: policies defined but not live-tested (no Supabase credentials in this env). Static review confirms ownership scoping by `auth.uid()`.
6. **Secrets**: `.env.local` gitignored and not tracked. No hardcoded secrets found.

## Regression tests

- `pnpm test` (86 tests) pass.
- `pnpm typecheck` pass.
- `pnpm audit` clean.

## Remaining

- Live RLS verification requires Supabase credentials.
- CSRF tokens if deploying to a different origin.
- Distributed rate limiting for multi-instance.
PY