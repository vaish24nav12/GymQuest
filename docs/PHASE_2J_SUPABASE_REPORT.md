# GymQuest — Phase 2J Supabase report

Date: 2026-12-02
Baseline commit: `b72c486`
Project: the configured Supabase project from `.env.local` (reference not reproduced)
Method: live HTTPS probes with the configured keys, PostgREST schema inspection, and
authenticated API calls from the running production build. No value, key, project
reference or user record is reproduced in this document.

## 1. Verdict

| Question | Answer |
| --- | --- |
| Is the Supabase project reachable? | **Yes** |
| Do the configured keys authenticate? | **Yes** (publishable for user flows, secret for admin/PostgREST) |
| Is the live schema the schema Phase 2I expects? | **No** |
| Can the app persist Phase 2 data today? | **No** — four tables and three columns are missing |
| Was any schema change applied during this audit? | **No** — the credential required for DDL is absent |

## 2. Connectivity

| Probe | Result |
| --- | --- |
| `GET /auth/v1/health` | **200** |
| `GET /auth/v1/settings` | **200** — email provider enabled, signup enabled, email autoconfirm **off** |
| `GET /rest/v1/` with secret key | **200** — 26 tables, 3 RPCs |
| `GET /rest/v1/` with publishable key | **401** — the OpenAPI root requires a secret key (expected) |
| Admin API `GET /auth/v1/admin/users` | **200** — 1 pre-existing user (not read beyond the count, not modified) |
| Anonymous table read | **200 / 0 rows** for every personal table |
| Anonymous table write | **401 / `42501` permission denied** |

## 3. Live schema inventory

### Present (26)

`achievements`, `activities`, `activity_sessions`, `activity_types`, `blocked_users`,
`challenge_participants`, `comments`, `community_challenges`, `community_posts`,
`cosmetics`, `friends`, `levels`, `notifications`, `post_reactions`, `quest_categories`,
`quests`, `reports`, `rest_days`, `subscriptions`, `user_achievements`,
`user_cosmetics`, `user_preferences`, `user_quests`, `users`, `xp_transactions`.

### RPCs present (3)

`award_xp`, `complete_quest`, `metric_value`.

### Missing — required by `supabase/migrations/phase2.sql`

| Object | Probe | Live response |
| --- | --- | --- |
| `public.saved_exercises` | `GET /rest/v1/saved_exercises` | **404 `PGRST205`** — “Could not find the table 'public.saved_exercises' in the schema cache” |
| `public.exercise_history` | `GET /rest/v1/exercise_history` | **404 `PGRST205`** |
| `public.personal_routines` | `GET /rest/v1/personal_routines` | **404 `PGRST205`** |
| `public.sync_state` | `GET /rest/v1/sync_state` | **404 `PGRST205`** |

### Missing — required by `supabase/migrations/phase2i.sql`

Live `activity_sessions` columns:

```
id, user_id, type_id, title, duration_seconds, started_at, ended_at, source, note
```

Absent: `sets`, `client_id`, `updated_at` (and the Phase 2I indexes built on them).

`user_preferences` still carries the pre-Phase-2I theme constraint. A valid
authenticated update to `theme = 'dark'` (a value the app sends) returns:

```
400  23514  new row for relation "user_preferences" violates check constraint "user_preferences_theme_check"
```

`theme = 'midnight'` succeeds, confirming the live constraint only accepts the legacy
`midnight / aurora / ember` set while the application offers `light / dark / system`.

## 4. Live API behaviour from the production build

All calls were made from an authenticated browser session for an isolated test account.

| Endpoint | Method | Result |
| --- | --- | --- |
| `/api/health` | GET | **200** `{"mode":"supabase","stripe":true}` |
| `/api/preferences` | GET | **200** with the user's row |
| `/api/preferences` (`soundEnabled`, `reducedMotion`, `quietHours`) | POST | **200** `{"ok":true}` — persisted |
| `/api/preferences` (`theme: "light"`) | POST | **500** `WRITE_FAILED` — theme check constraint |
| `/api/saved-exercises` | GET | **500** `READ_FAILED` — `public.saved_exercises` missing |
| `/api/saved-exercises` | POST | **500** `WRITE_FAILED` — table missing |
| `/api/routines` | GET | **500** `READ_FAILED` — `public.personal_routines` missing |
| `/api/routines` | POST | **500** `CREATE_FAILED` — table missing |
| `/api/exercise-history` | GET | **500** `READ_FAILED` — `public.exercise_history` missing |
| `/api/exercise-history` | POST | **500** `READ_FAILED` — table missing |
| `/api/workout-sessions` | GET | **200** `{"sessions":[],"nextOffset":…}` — base table reads |
| `/api/workout-sessions` | POST | **500** `READ_FAILED` — `column activity_sessions.sets does not exist` |

The API routes return their own JSON errors; they do not crash. The failures are
schema failures, not code exceptions.

## 5. Why the migrations were not applied

`scripts/apply-schema.mjs` applies `supabase/schema.sql` and every file in
`supabase/migrations/` through the Management API:

```
POST https://api.supabase.com/v1/projects/<ref>/database/query
Authorization: Bearer <SUPABASE_ACCESS_TOKEN>
```

- `SUPABASE_ACCESS_TOKEN` is present in `.env.local` but **empty**.
- No database URL, password or connection string is configured.
- The secret/service-role key authenticates PostgREST and Auth but **cannot execute
  DDL** and is not a Management API credential.
- No `supabase` or `psql` binary is installed in this environment.

No DDL statement was executed. The three files are idempotent (`create table if not
exists`, `add column if not exists`, `drop policy if exists`), so applying them twice
is safe.

**Exact input required to unblock:** either

1. a Supabase Personal Access Token (`sbpat_…`) with access to this project, exported
   as `SUPABASE_ACCESS_TOKEN` in the shell that runs `pnpm setup:db`; or
2. the project database connection string/password; or
3. a human runs `supabase/schema.sql`, `supabase/migrations/phase2.sql` and
   `supabase/migrations/phase2i.sql` in the Supabase SQL editor.

Do not paste the token or password into chat.

## 6. Migration-ledger finding

There is no record in the repository of which migration was applied to which project.
The live project is at the base schema plus at least one earlier theme constraint, but
not `phase2.sql` or `phase2i.sql`. Drift was invisible until probed. Recommend adding a
`supabase_migrations` ledger or a `scripts/verify-schema.mjs` check that fails CI when a
required table/column is absent.

## 7. Limitations

- The existing project user was not inspected beyond the aggregate admin count.
- No performance or load testing of the database was performed.
- RLS results are in `PHASE_2J_RLS_REPORT.md`; only existing tables could be tested.
