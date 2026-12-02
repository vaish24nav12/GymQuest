# GymQuest — Phase 2J environment audit

Date: 2026-12-02
Repository: GymQuest (private), branch `main`
Baseline commit: `b72c4862354b1528eee95c25606019aff92b0e87`

This audit records configuration **names and shapes only**. No `.env.local` value,
project reference, API key, token, password or user record is reproduced here.

## 1. Method

- Read `.env.local` programmatically and printed only variable names, lengths, key
  families (`sb_publishable_`, `sb_secret_`, `pk_`) and URL structure (scheme, host
  suffix, trailing slash). Values were never printed.
- Probed the Supabase project over HTTPS with the publishable and secret keys; only
  HTTP status codes, PostgREST error codes and aggregate counts were recorded.
- Compared the live PostgREST schema with `supabase/schema.sql`,
  `supabase/migrations/phase2.sql` and `supabase/migrations/phase2i.sql`.
- Read the application's Supabase clients, proxy, API routes and Playwright config.
- Created two isolated test identities through the Supabase admin API for live auth
  and RLS checks. Credentials are stored outside the repository
  (`/tmp/opencode/phase2j-accounts.json`, mode 600) and are removed at the end of the
  milestone. The existing project user was not read, modified or deleted.

## 2. Environment files

| Item | Result |
| --- | --- |
| `.env.local` present | Yes (1549 bytes, mode 644) |
| Git-ignored | Yes — `.gitignore` line 19 (`.env.*`) |
| `.env.example` present | Yes; documents the public and server-only Supabase/Stripe/OpenAI names |
| Duplicate disabled copy | Removed during Phase 2I close-out; only `.env.local` remains |
| Secrets committed | No — `git status` clean; secret scan of the Phase 2I diff was clean |

## 3. Variable inventory (names only)

| Name | Scope | Present | Shape observed |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | public | yes | HTTPS, host ends `.supabase.co`, trailing slash |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | yes | `sb_publishable_…`, 46 chars |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | yes | `sb_publishable_…`, 46 chars (duplicate of the above) |
| `SUPABASE_URL` | server | yes | same project host |
| `SUPABASE_PUBLISHABLE_KEY` | server | yes | `sb_publishable_…` |
| `SUPABASE_SERVICE_ROLE_KEY` | server-only | yes | `sb_secret_…`, 41 chars |
| `SUPABASE_SECRET_KEY` | server-only | yes | `sb_secret_…`, 41 chars (duplicate) |
| `SUPABASE_JWKS_URL` | server | yes | HTTPS, project host, JWKS path |
| `SUPABASE_ACCESS_TOKEN` | tooling | **present but empty** | **required to apply schema via `scripts/apply-schema.mjs`** |
| `NEXT_PUBLIC_APP_URL` | public | yes | `http://localhost:3000` — **not a production URL** |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | public | yes | `pk_…` |
| `STRIPE_SECRET_KEY` | server-only | yes | present (not probed) |
| `STRIPE_PRICE_PLUS` | server-only | yes | present (not probed) |
| `STRIPE_WEBHOOK_SECRET` | server-only | yes | present (not probed) |
| `OPENAI_API_KEY` | server-only | yes | present (not probed) |
| `RECOMMENDATION_MODEL` | server-only | yes | present |
| `DEMO_CHECKOUT_USER_ID` | demo only | yes | present |

Checks:

- No service-role/secret value is exposed through a `NEXT_PUBLIC_*` name.
- The browser clients use `NEXT_PUBLIC_SUPABASE_URL` +
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` only (`src/lib/supabase/client.ts`).
- The server admin client uses `SUPABASE_SERVICE_ROLE_KEY` only
  (`src/lib/supabase/server.ts`) and is marked `server-only`.
- `SUPABASE_ACCESS_TOKEN` is empty, so `scripts/apply-schema.mjs` exits before any
  database change. No database password/connection string is configured either.

## 4. Supabase project connectivity

| Probe | Result |
| --- | --- |
| `GET /auth/v1/health` | **200** — project reachable |
| `GET /auth/v1/settings` | **200** — email provider enabled; signup enabled; email autoconfirm **off** |
| `GET /rest/v1/` with secret key | **200** — PostgREST reachable |
| `GET /rest/v1/` with publishable key | **401** — root OpenAPI requires a secret key (expected) |
| Admin users with secret key | **200** — one existing user (not touched) |
| Anonymous table read | **200 with 0 rows** — RLS denies anonymous visibility |
| Anonymous write | **401 / `42501`** — permission denied |

The project is live and the configured keys authenticate. It is **not** at the schema
level the Phase 2I application expects.

## 5. Migration status

### Applied (base schema from `supabase/schema.sql`)

The live PostgREST schema exposes:
`users`, `user_preferences`, `activity_sessions`, `activity_types`, `levels`,
`quests`, `user_quests`, `xp_transactions`, `achievements`, `user_achievements`,
`cosmetics`, `user_cosmetics`, `friends`, `community_challenges`,
`challenge_participants`, `community_posts`, `post_reactions`, `comments`,
`notifications`, `subscriptions`, `reports`, `blocked_users`, `activities`,
`rest_days`, plus the base RPCs.

### Not applied (`phase2.sql`)

| Expected object | Live result |
| --- | --- |
| `public.saved_exercises` | **404 `PGRST205`** — not in schema cache |
| `public.exercise_history` | **404 `PGRST205`** |
| `public.personal_routines` | **404 `PGRST205`** |
| `public.sync_state` | **404 `PGRST205`** |

### Not applied (`phase2i.sql`)

| Expected change | Live result |
| --- | --- |
| `activity_sessions.sets` | **400 `42703`** — column does not exist |
| `activity_sessions.client_id` | not exposed |
| `activity_sessions.updated_at` | not exposed |
| `exercise_history.client_id/session_id/updated_at` | table missing |
| `personal_routines.client_id/deleted_at` | table missing |
| Theme constraint `light/dark/system/midnight/aurora/ember` | **not applied**; live constraint only accepts `midnight/aurora/ember` |

Live evidence: a valid authenticated PATCH of `user_preferences.theme = 'dark'` (the
value the application sends) returns **400 `23514`**, violating
`user_preferences_theme_check`. `theme = 'midnight'` succeeds.

## 6. Why the migrations cannot be applied from this environment

`scripts/apply-schema.mjs` applies `supabase/schema.sql` plus every migration through
the Supabase Management API:

```
POST https://api.supabase.com/v1/projects/<ref>/database/query
Authorization: Bearer <SUPABASE_ACCESS_TOKEN>
```

`SUPABASE_ACCESS_TOKEN` is empty and no database URL/password is configured. The
service-role key authenticates PostgREST/Auth but cannot execute DDL and is not a
Management API credential. No schema change was attempted.

**Exact missing input:** one of

1. a Supabase Personal Access Token (`sbpat_…`) with access to this project, exported
   as `SUPABASE_ACCESS_TOKEN` in the shell that runs `pnpm setup:db`; or
2. the project's database connection string/password, if the migrations are applied
   with a Postgres client; or
3. a human runs the three idempotent SQL files in the Supabase SQL editor:
   `supabase/schema.sql`, `supabase/migrations/phase2.sql`,
   `supabase/migrations/phase2i.sql`.

Do not paste the token into chat. Export it locally or apply the SQL in the dashboard.

## 7. Authentication configuration

- Email/password provider is enabled; signup is enabled; email confirmation is
  required for normal signups.
- The app's `/auth` page supports sign-in, sign-up and password reset
  (`src/app/auth/page.tsx`).
- The route proxy (`src/proxy.ts`) redirects unauthenticated requests to
  `/auth?next=…`, with public paths `/auth`, `/api/health`,
  `/manifest.webmanifest`, `/offline` and `/api/exercises`.
- Demo mode is a separate build-time path: when the Supabase public variables are
  absent, `supabaseConfigured` is false, cloud calls are skipped and local demo data is
  used. The live build has them, so demo mode is not active in the live server.
- For Phase 2J, two confirmed test identities were created through the admin API
  because normal signup requires email confirmation. They are isolated from the
  existing project user.

## 8. Playwright and test setup

- `playwright.config.ts`: chromium + Pixel 5 mobile, one worker, `webServer` runs
  `pnpm build && pnpm start`, base URL `http://localhost:3000`.
- `e2e/smoke.spec.ts` mocks `/api/**` with `page.route`; it does **not** use live
  accounts or a live database.
- `e2e/a11y.spec.ts` scans six routes with axe-core.
- No live test accounts, credentials or fixture tokens are committed.
- Chromium is installed at `/root/.cache/ms-playwright/chromium-1255`; Lighthouse
  13.6.0 and axe 4.11.0 are installed as dev dependencies.

## 9. Configuration findings that affect production readiness

| # | Finding | Severity |
| --- | --- | --- |
| E1 | Phase 2 tables and Phase 2I columns are absent from the live project | **Critical** — live sync cannot work |
| E2 | Live theme constraint rejects the app's `light/dark/system` values | **High** — preference writes fail |
| E3 | `SUPABASE_ACCESS_TOKEN` empty; no DB credential, so migrations cannot be applied here | **Blocker** for live schema verification |
| E4 | `NEXT_PUBLIC_APP_URL` is `http://localhost:3000` | **High** for production auth redirects/links |
| E5 | Email confirmation is required for self-service signup; no live signup flow was completed end-to-end | Medium — test identities were admin-confirmed |
| E6 | The repository `.env.example` omits `SUPABASE_ACCESS_TOKEN` and the `SUPABASE_*` duplicate names | Low — tooling discoverability |
| E7 | Base schema and migrations are not recorded as applied (no migration ledger) | Medium — drift is invisible until probed |

## 10. What this audit does not claim

- It does not claim the live database is production-ready.
- It does not claim RLS is verified for the four missing tables; only the tables that
  exist were tested (see `PHASE_2J_RLS_REPORT.md`).
- It does not claim any secret is valid beyond the successful authenticated probes
  recorded above.
- It does not claim the existing project user's data was inspected; it was not.
