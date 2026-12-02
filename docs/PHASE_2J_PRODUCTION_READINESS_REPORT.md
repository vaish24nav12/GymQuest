# GymQuest — Phase 2J production readiness report

Date: 2026-12-02
Baseline commit: `b72c486`
Scope: live-environment verification only. No product redesign, no schema change, no
deployment, no infrastructure change.

## 1. Final status

# **NOT READY**

The application builds, authenticates, and enforces RLS correctly on the tables that
exist. It cannot be called production-ready — or even staging-ready — because the live
database is missing the tables and columns that the Phase 2 product writes to, and
several user-facing flows are broken in the live build.

No readiness claim is made beyond the evidence in this report.

## 2. Evidence summary

| Dimension | Status | Evidence |
| --- | --- | --- |
| Live Supabase reachability | **Pass** | `/auth/v1/health` 200, PostgREST 200, keys authenticate |
| Live schema matches application | **Fail** | 4 tables missing, 3 columns missing, stale theme constraint |
| RLS — anonymous | **Pass** | 0 rows on all personal tables; writes `401 / 42501` |
| RLS — cross-user | **Pass** | 0 rows; update/delete affect 0 rows; spoofed insert `403 / 42501` |
| RLS — Phase 2 tables | **Blocked** | tables do not exist |
| Authentication — sign-in | **Pass** | session cookie, reload persistence, generic errors |
| Authentication — post-login redirect | **Fail** | lands on `/auth?next=%2F` (3/3 reproductions) |
| Authentication — password reset | **Fail** | reset link target never reads `mode`; no new-password step |
| Cross-device preferences | **Pass** | device 2 restores device 1's values; account-scoped |
| Cross-device theme | **Fail** | live constraint rejects `light/dark/system` |
| Cross-device workout data | **Blocked** | missing tables/columns |
| Offline queue mechanics | **Pass** | queued with real user id, optimistic update, retry/backoff |
| Offline replay | **Fail** | `http_500` from missing tables/columns |
| Offline cold start | **Fail** | no service worker registered; reload offline fails |
| Cloud hydration recovery | **Fail** | persisted `hydrating: true` deadlocks permanently |
| E2E suite | **Fail** | 16/36 passed; suite is demo-mode only; a11y scans wrong page |
| Accessibility | **Partial** | 2 serious on `/profile`; moderate landmarks on mobile |
| Performance | **Fail** | 1.9 MB compressed JS chunk; mobile LCP 17 s, TBT 9.4 s |
| SEO / crawler surface | **Fail** | `robots.txt` 307 → `/auth`; `favicon.ico` 404 |
| Security headers | **Fail** | no CSP, no `X-Frame-Options`/`frame-ancestors` |
| Typecheck / unit tests / build | **Pass** | see §7 |
| Production URL configured | **Fail** | `NEXT_PUBLIC_APP_URL=http://localhost:3000` |

## 3. Blocking defects

### B1 — Live schema is pre-Phase-2 (critical)

`public.saved_exercises`, `public.exercise_history`, `public.personal_routines` and
`public.sync_state` do not exist (`PGRST205`). `activity_sessions` lacks `sets`,
`client_id` and `updated_at`. `user_preferences` still rejects `light/dark/system`
(`23514`).

Consequence: saving an exercise, logging a set, creating a routine and reading exercise
history all return `500`; sync queues grow and never drain; theme choice cannot be
saved or restored on another device.

### B2 — Sign-in redirect race (high)

After a correct password, the user lands on `/auth?next=%2F`. The session is valid and a
second navigation succeeds, but the first login looks like a failure. Reproduced 3/3.

### B3 — Password recovery is incomplete (high)

`resetPasswordForEmail` redirects to `/auth?mode=reset`, but the auth page never reads
`mode` and has no `updateUser({ password })` step. A user who forgot their password
cannot recover the account.

### B4 — Offline cold start does not exist (high)

`public/sw.js` is never registered: `navigator.serviceWorker.getRegistrations()` is
empty after normal use, and a reload while offline fails with
`net::ERR_INTERNET_DISCONNECTED`. The cause is registering inside a late `load`
listener in `src/components/pwa-register.tsx`. Even after registration is fixed, the
precache of `/` would fail for signed-out users because `/` redirects to `/auth`.

### B5 — Cloud hydration can deadlock permanently (high)

`hydrateFromCloud` returns early when `sync.hydrating` is true, and that flag is
persisted. An interrupted load leaves the app showing “Restoring from cloud…” forever;
the “Restore from cloud” button cannot recover because the guard runs before `force`.

### B6 — 1.9 MB compressed JS chunk (high)

`src/data/exercises.json` (15.7 MB raw, 2,200 entries) is bundled into a client chunk
served on every route. Lighthouse mobile: LCP 17.0 s, TBT 9.4 s. Desktop `/auth`:
Performance 42, LCP 4.0 s, TBT 2.25 s.

### B7 — E2E suite gives false assurance (high, process)

Against the live build it is 16/36 and the 12 “passing” accessibility tests all scanned
the sign-in page after redirects. The suite cannot validate the environment it is
pointed at.

### B8 — Accessibility on real screens (medium-high)

`/profile` (desktop): `color-contrast` 2.8:1 and 1.89:1 on rank text (4 nodes), and a
link distinguished by colour only (1.69:1). Mobile: no `<main>` landmark on every route.

### B9 — Production configuration and headers (medium)

`NEXT_PUBLIC_APP_URL` is localhost; `robots.txt` is behind auth; `favicon.ico` 404s; no
CSP or clickjacking protection; the Supabase auth cookie is readable from JavaScript.

### B10 — API contract for unauthenticated clients (low-medium)

Every protected `/api/*` returns `307` HTML to `/auth` instead of `401` JSON. Route
handlers do check auth, so this is a contract problem, not a leak.

## 4. What is genuinely solid

- RLS on the 24 existing base tables: anonymous sees nothing, a user sees only their
  rows, cross-user reads return zero, cross-user writes affect zero rows, spoofed
  `user_id` inserts are rejected. No leakage found.
- Sign-in, session persistence and sign-out work; error messages do not enumerate users;
  JWTs are `authenticated`, correctly scoped and 1 h.
- The offline queue is durable, account-scoped, optimistic, and never writes under the
  `demo-user` placeholder.
- Preferences round-trip across independent browser contexts.
- The app builds cleanly and unit tests pass (see §7).
- CLS is 0 on every measured page.

## 5. Exact input needed to unblock the blocked work

One of:

1. **Supabase Personal Access Token** (`sbpat_…`) with access to the project, exported
   as `SUPABASE_ACCESS_TOKEN` in the shell that runs `pnpm setup:db`; or
2. the project **database connection string / password** for a Postgres client; or
3. a human runs, in the Supabase SQL editor, the three idempotent files:
   `supabase/schema.sql`, `supabase/migrations/phase2.sql`,
   `supabase/migrations/phase2i.sql`.

Do not paste the token or password into chat. Export it locally or run the SQL in the
dashboard. After that, Phase 2J must be re-run for the four tables, the Phase 2I
columns, theme writes, cross-device workout data and offline replay.

Also needed before any deployment:

4. the real production origin for `NEXT_PUBLIC_APP_URL` (and the Supabase Auth
   redirect allow-list), and
5. a decision to fix B2–B7 and B8–B10 (they are code/config fixes, not infrastructure).

## 6. Go / no-go gates

| Gate | Required before | Current |
| --- | --- | --- |
| G1 Schema applied and verified | Staging | **Fail** |
| G2 Live E2E suite green on the target env | Staging | **Fail** |
| G3 Sign-in lands on the app; reset works | Staging | **Fail** |
| G4 Offline cold start + replay verified | Production | **Fail** |
| G5 Hydration cannot deadlock | Staging | **Fail** |
| G6 No serious axe findings | Production | **Fail** |
| G7 JS payload under budget (e.g. < 500 KB compressed initial) | Production | **Fail** |
| G8 Production URL + auth redirect allow-list | Staging | **Fail** |
| G9 CSP + clickjacking headers | Production | **Fail** |
| G10 RLS verified on all written tables | Staging | **Fail** (4 tables untestable) |

## 7. Validation run for this milestone

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `pnpm typecheck` | see §8 |
| Unit tests | `pnpm test` | see §8 |
| Production build | `pnpm build` | exit 0; 34 routes |
| Dependency audit | `pnpm audit` | see §8 |
| Live E2E | `playwright test` | 16 passed / 20 failed / exit 1 |
| Lighthouse | `/auth` desktop/mobile | 42 / 36 performance |
| axe (authenticated) | 9 routes × 2 viewports | 2 serious on `/profile` |

The exact command output for the final gate run is appended in §8 so the claim is
reproducible.

## 8. Final gate output

Filled by the final validation run immediately before publication
(`docs/PHASE_2J_GATE_OUTPUT.txt`):

```
$ pnpm typecheck                exit 0
$ pnpm test                     17 files, 144 tests, all passed, exit 0
$ pnpm audit --prod             no known vulnerabilities, exit 0
$ pnpm build                    exit 0, 34 routes
$ playwright test               16 passed / 20 failed, exit 1
$ lighthouse /auth (desktop)    Perf 42, A11y 100, BP 96, SEO 91
$ lighthouse /auth (mobile)     Perf 36, A11y 100, BP 96, SEO 91
$ axe authenticated             2 serious (/profile desktop), moderate landmarks
```

## 9. Verdict

**NOT READY.**

This is not a judgement that the code is poor. RLS, session handling, queue design and
build health are sound. It is a judgement that the deployed data plane does not match
the application, that the offline and recovery promises are not kept, and that the
accessibility and performance evidence is not yet good enough for real users.

Recommended sequence:

1. Apply the three SQL files (needs input in §5).
2. Re-run this audit for the newly created tables/columns.
3. Fix B2, B3, B5 (small, high-value code changes).
4. Fix B4 (service worker registration + precache target).
5. Split the exercise dataset out of the client bundle (B6).
6. Fix the a11y findings and make the E2E/a11y suites environment-aware (B7, B8).
7. Set the production URL and add security headers (B9).
8. Re-run gates. If all green, the status becomes **READY FOR STAGING**; production
   still needs real-device offline testing and a load test.
