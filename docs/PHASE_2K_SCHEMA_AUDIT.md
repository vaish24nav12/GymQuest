# GymQuest — Phase 2K schema audit

Date: 2026-12-05
Baseline commit: `8b305ef`
Repository: GymQuest `main`
Scope: read-only audit of repository SQL + read-only live database inspection. **No migration has been applied.** No user data was read, modified, or deleted beyond aggregate/shape probes. No credentials are reproduced.

## 1. Actual repository paths

The Phase 2K brief lists three files; all exist:

| File | Exists | Notes |
| --- | --- | --- |
| `supabase/schema.sql` | yes (518 lines) | Base schema; header says apply with `supabase db push` or SQL editor; idempotent (`create table if not exists`) |
| `supabase/migrations/phase2.sql` | yes (73 lines) | Phase 2 tables + RLS + theme fix. **Ends with a stray `PY` token (line 73)** |
| `supabase/migrations/phase2i.sql` | yes (72 lines) | Phase 2I columns + indexes + `exercise_history` backfill + theme fix |

There are no other files under `supabase/`. Only `supabase/migrations/` (no numbered prefixes, no `supabase/config.toml`, no `supabase/seed.sql`).

## 2. Application source of truth

Schema creation in repo is `supabase/schema.sql` plus `supabase/migrations/*`. The application never reads SQL; it reads/writes via `@supabase/supabase-js` and the Next.js route handlers.

### 2.1 Schema application script

`scripts/apply-schema.mjs` (`pnpm setup:db`):
- requires `SUPABASE_ACCESS_TOKEN` (Personal Access Token, `sbpat_…`), **not** an API key;
- reads `.env.local`, extracts `NEXT_PUBLIC_SUPABASE_URL`, picks `SUPABASE_SECRET_KEY ?? SUPABASE_SERVICE_ROLE_KEY`;
- builds `schema.sql` + every `supabase/migrations/*.sql` sorted by filename (`phase2.sql` before `phase2i.sql`), joined, and POSTs to Management API `POST /v1/projects/<ref>/database/query`;
- verifies a handful of base tables via PostgREST with the secret key.

**Defect found:** because `phase2.sql` ends with `PY`, the concatenated SQL passed to `/database/query` would raise a syntax error at the end. Applying `phase2.sql` verbatim is unsafe. The Postgres transaction behaviour of the Management `query` endpoint would determine rollback; do not rely on it. See §7.

### 2.2 Migration tracking

- No repository migration ledger: no `supabase_migrations` table read/written, no per-migration record, no checksum.
- `schema.sql` header says `supabase db push`, but there is no `supabase/config.toml`; `apply-schema.mjs` re-applies everything each time.
- Live `public.supabase_migrations` is **not exposed** via PostgREST (`PGRST205`). Whether Supabase's internal `supabase_migrations.schema_migrations` has entries cannot be checked with the available PostgREST + service-role access; it requires the Management API (`SUPABASE_ACCESS_TOKEN`) or direct DB. Treat as **unknown**, not empty.
- `apply-schema.mjs` does not write any ledger.

Conclusion (consistent with Phase 2J E7): which migration was applied to which project is **not recorded**. The live project is verified by object inspection, not by ledger.

## 3. Live database inspection (read-only)

Credentials are read from `.env.local`; values are never printed. Probes use PostgREST with the configured secret key; no DDL was executed; no rows were modified.

### 3.1 Live tables (26)

```
achievements, activities, activity_sessions, activity_types, blocked_users,
challenge_participants, comments, community_challenges, community_posts, cosmetics,
friends, levels, notifications, post_reactions, quest_categories, quests, reports,
rest_days, subscriptions, user_achievements, user_cosmetics, user_preferences,
user_quests, users, xp_transactions
```

(`schema.sql` defines 24; `supabase_migrations` in `public` absent. `activities` is a base table; `activity_sessions` separate.)

### 3.2 `activity_sessions` live columns

`id, user_id, type_id, title, duration_seconds, started_at, ended_at, source, note`

**Absent:** `sets`, `client_id`, `updated_at`. (Phase 2J finding confirmed fresh.)

### 3.3 `user_preferences` live columns

`user_id, sound_enabled, reduced_motion, quiet_hours, notifications, privacy, accessibility_needs, theme, updated_at`

`theme` default `'midnight'`. Single live user has `theme='midnight'`. The `user_preferences_theme_check` constraint (from `schema.sql`) currently accepts **only `('midnight','aurora','ember')`**. The `phase2.sql`/`phase2i.sql` widening has not been applied.

### 3.4 Missing-table probes

| Table | HTTP | PostgREST |
| --- | --- | --- |
| `public.saved_exercises` | 404 | `PGRST205` |
| `public.exercise_history` | 404 | `PGRST205` |
| `public.personal_routines` | 404 | `PGRST205` |
| `public.sync_state` | 404 | `PGRST205` |

### 3.5 Phase 2I column probes on `activity_sessions`

| Select | HTTP | PostgREST |
| --- | --- | --- |
| `sets` | 400 | `42703` column does not exist |
| `client_id` | 400 | `42703` |
| `updated_at` | 400 | `42703` |

### 3.6 Foreign-key targets

- `users.id` ← `auth.users(id) on delete cascade` (`public.handle_new_user` trigger creates `users` + `user_preferences`).
- `activity_sessions.user_id → public.users(id) on delete cascade`.
- `activity_sessions.type_id → public.activity_types(id)`. Live `activity_types` has 9 rows including `strength-learning` (app writes `type_id='strength-learning'`). Not a missing FK target.
- New Phase 2 tables reference `public.users(id) on delete cascade`.

### 3.7 RLS on live (existing tables)

`schema.sql` enables RLS on all 24 base tables (397-418) with owner policies. Phase 2J re-verified live: anonymous sees 0 rows; a user sees only own rows; cross-user read returns 0; cross-user update/delete affects 0; spoofed `user_id` insert `403/42501`. `users` has an extra `users read` branch allowing reading a public-profile user. `user_preferences` `preferences own` `for all using (user_id = auth.uid()) with check (user_id = auth.uid())`. `activity_sessions` `... own` policy. Live RLS enabled; not disabled by anything. Phase 2 policies for the 4 missing tables cannot be verified because tables are absent.

### 3.8 Auth / service-role

- `src/lib/supabase/client.ts` browser uses `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable). `@supabase/ssr`.
- `src/lib/supabase/server.ts` server-only `createAdminClient` uses `SUPABASE_SERVICE_ROLE_KEY`. **API routes use `createAdminClient` and filter `user_id = user.id` manually.** RLS is bypassed by service-role; ownership is enforced in application code. (See security review.) `user.id` comes from `supabase.auth.getUser()`.
- No `SUPABASE_ACCESS_TOKEN` (empty in `.env.local`), no DB password/connection string. No schema change possible from this environment. (Phase 2J E3.)

## 4. Application database queries (affected)

### 4.1 `/api/saved-exercises` (`src/app/api/saved-exercises/route.ts`)

- GET `admin.from("saved_exercises").select("exercise_id").eq("user_id", user.id)`
- POST saved=true `admin.from("saved_exercises").upsert({user_id, exercise_id}, {onConflict:"user_id,exercise_id"})`
- POST saved=false `admin.from("saved_exercises").delete().eq("user_id", user.id).eq("exercise_id", exerciseId)`
- Requires `public.saved_exercises`. Currently 500 `PGRST205`. PK `(user_id, exercise_id)` matches `onConflict`.

### 4.2 `/api/exercise-history` (`src/app/api/exercise-history/route.ts`)

- GET `admin.from("exercise_history").select("*").eq("user_id", user.id).order("performed_at",desc).range(...)`, optional `.eq("exercise_id")`, `.gt("performed_at", since)`
- POST idempotent by `client_id` (`.eq("user_id",...).eq("client_id",...)`) or legacy `(user_id, exercise_id, session_id)`; inserts `user_id, exercise_id, session_id, client_id, sets, reps, weight, unit, performed_at, note, updated_at`
- zod: `sets` int 0..1000 default 1; `reps` int 0..1000; `weight` 0..10000; `unit` kg|lb; `sessionId` optional 120; `clientId` optional 120; `note` 500.
- Requires `public.exercise_history` + `client_id`,`session_id`,`updated_at`. Currently 500. **Not in Phase 2J's short required list but required by app + `phase2i.sql`.**

### 4.3 `/api/routines` (`src/app/api/routines/route.ts`)

- GET `admin.from("personal_routines").select("*").eq("user_id",user.id).order("updated_at",desc).limit(500)` (includes tombstones; app filters `deleted_at`)
- POST update `.eq("id").eq("user_id")`; sets `client_id`, `deleted_at:null`, `updated_at`; insert `user_id,name,description,exercises,updated_at,client_id`; idempotent by `client_id`
- DELETE soft `.update({deleted_at:now, updated_at:now}).eq("user_id").eq("id"|"client_id")`
- Requires `public.personal_routines` + `client_id`,`deleted_at`. Currently 500. App `id` must be a `uuid` (`z.string().uuid()`); PK `uuid`.
- `name` 1..80; `exercises` jsonb array ≤100.

### 4.4 `/api/workout-sessions` (`src/app/api/workout-sessions/route.ts`)

- GET `admin.from("activity_sessions").select("*").eq("user_id").eq("type_id","strength-learning").order("started_at",desc).range(...)`
- POST reads `(user_id, client_id)`, unions `sets` by set id; insert `user_id,type_id,title,duration_seconds,started_at,ended_at,source,note,sets,client_id,updated_at`; update `sets,ended_at,updated_at`
- `duration_seconds` clamp 0..10800; `title` 1..120; `source` timer|manual|integration; `sets` array ≤500.
- Requires `activity_sessions.sets`, `.client_id`, `.updated_at`. Currently 500 `column activity_sessions.sets does not exist`. (GET already returns 200 on the base table.)

### 4.5 `/api/preferences` (`src/app/api/preferences/route.ts`)

- GET `admin.from("user_preferences").select("*").eq("user_id").maybeSingle()`
- POST upsert `onConflict:"user_id"`, `updated_at=now`, sets `theme,sound_enabled,reduced_motion,quiet_hours,notifications,privacy,accessibility_needs`
- `theme` zod `enum(["light","dark","system"])`. Currently POST `theme='light'|'dark'|'system'` → 500 `23514`. `soundEnabled/reducedMotion/quietHours` work.
- `updated_at` exists. PK `user_preferences.user_id`. Good.

### 4.6 `sync_state`

`public.sync_state` created by `phase2.sql`, RLS + owner policy + grants. **No application route currently reads or writes `sync_state`.** It is a required object per Phase 2K but not used by app code. Keep for forward compatibility; do not invent app changes.

### 4.7 Sync layer (`src/lib/offline-sync.ts`, `src/lib/store.ts`, `src/lib/sync-merge.ts`)

Offline queue is client-side IndexedDB (`gymquest-sync`/`operations`), account-scoped; `SyncOperation` union; endpoints `/api/saved-exercises`, `/api/preferences`, `/api/routines`, `/api/workout-sessions`, `/api/exercise-history`. Replay failure today is `http_500` from missing schema, not queue bug. Phase 2J B5 hydration deadlock noted; not a schema issue.

## 5. TypeScript types vs SQL

There are **no generated Supabase `Database` types**. App uses hand-written interfaces.

| TS type | Source | SQL match | Mismatches |
| --- | --- | --- | --- |
| `ServerSessionRow` | `sync-merge.ts` | `activity_sessions` | `sets?: unknown`, `client_id?`, `updated_at?` optional in TS; required/present in DB. `ended_at` optional; DB `not null default now()`. Omits `duration_seconds`,`type_id`,`source` (not needed). |
| `ServerHistoryRow` | `sync-merge.ts` | `exercise_history` | **TS omits `sets`,`updated_at`**; `unit?: string|null` but DB `not null default 'kg'`; `session_id`,`client_id`. DB `weight numeric` vs TS `number`. `reps` int. |
| `ServerRoutineRow` | `sync-merge.ts` | `personal_routines` | `deleted_at?`, `client_id?`, `created_at?`, `updated_at?`. `exercises?: unknown`. Matches. |
| `SyncOperation` | `offline-sync.ts` | n/a (client) | client-side; `userId`. |
| `SyncState`/`SyncStatus` | `offline-sync.ts`/`store.ts` | `sync_state` (DB) vs `sync` (persisted client) | **Two different concepts share a name.** DB `sync_state` (`user_id,last_synced_at,pending_count,updated_at`) vs client `sync` (`hydrating,hydratedFor,pending,failed,...`). Not a conflict; but no app link. |
| `UserPreferences` | `store.ts` | `user_preferences` | `theme` `ThemeMode` light/dark/system; **DB default `midnight`, check currently rejects app values**; legacy `midnight` normalized by `normalizeTheme`. |
| `activity_types` | n/a | `activity_types` | app writes `strength-learning`. present. |

No TS enum mismatch for `unit`. `PersonalRoutine` app type in `workouts.ts` maps to `personal_routines`. No generated `zod` from DB.

## 6. Phase 2J findings re-confirmed

Phase 2J (`docs/PHASE_2J_*.md`, commit `8b305ef`): E1 critical schema missing; E2 theme constraint; E3 no PAT/DB creds; B1; etc. Fresh Phase 2K probes reproduce exactly. No new app-side defect found in schema mapping. Phase 2J a11y/auth/offline/perf issues are out of scope for Phase 2K but not caused by schema; listed in their reports.

## 7. Migration safety review (repo files)

### `supabase/schema.sql`

- `create table if not exists` everywhere; `create or replace function`; `drop trigger if exists`; `drop policy if exists`; `alter table ... enable row level security`; `create index if not exists`. Idempotent. Re-applying to a populated DB preserves data. (Policy `drop`/`create` momentarily removes policy then re-adds; safe in a transaction.)
- Theme check in base `schema.sql` is the **narrow** `('midnight','aurora','ember')`; `phase2.sql`/`phase2i.sql` widen it. Apply base first. (Live has narrow.)
- `handle_new_user` uses `on conflict (id) do nothing`. `user_preferences(user_id) values(new.id) on conflict do nothing`. no data loss.
- Server reward RPCs use `security definer` etc. Not relevant to Phase 2K tables but note `search_path=public`.

### `phase2.sql`

- `create table if not exists` ×4; `create index if not exists`; `alter table ... enable row level security`; `drop policy if exists` + `create policy`; `grant`.
- `alter table user_preferences drop constraint if exists user_preferences_theme_check; add constraint ... check(light,dark,system,midnight,aurora,ember)`. **Not data-destructive;** adding constraint validates existing rows. Existing `midnight/aurora/ember` valid. But if any row has an unexpected `theme`, `ADD CONSTRAINT` would fail (not silently fix). Safe.
- **No table drops; no column drops; no data deletes.** But **trailing `PY` (line 73) makes the file invalid SQL.** Not applied here; must be removed before any execution. (Prepared safe SQL in `PHASE_2K_MIGRATION_SQL.md` omits it.)
- RLS not disabled. Ownership `user_id = auth.uid()`. Grants only `to authenticated`.

### `phase2i.sql`

- `alter table ... add column if not exists`. `sets jsonb not null default '[]'`, `client_id text`, `updated_at timestamptz not null default now()`, `session_id text`, `deleted_at timestamptz`. `create unique index if not exists` partial `where client_id is not null`. `create index if not exists`.
- **Data modification:** `update public.exercise_history set session_id = note where session_id is null and note is not null;` — a one-time backfill. Not destructive (only fills a newly added column) but **it does modify existing rows**. Requirement says do not modify existing user data. On live, `exercise_history` is absent (table created in same run, empty), so it's a no-op. On any DB where `exercise_history` already has rows, it would backfill `session_id`. **Prepared safe SQL omits this `UPDATE`.** Document as optional, reviewed backfill.
- Theme widening repeated. RLS not re-created; comment says policies from `phase2.sql`.
- Depends on `phase2.sql` having created `exercise_history`/`personal_routines`. Order matters.
- `add column if not exists ... not null default` on a populated table fills existing rows with the default; not data loss but changes stored value. On live these tables/columns are absent, so no existing rows. On a populated DB, review.

### `scripts/apply-schema.mjs`

Re-applies `schema.sql` + all migrations. Combined with `PY`, currently would fail. No ledger. `reuse`? It would re-run `schema.sql` `drop policy`/`add constraint` etc. Safe but the `PY` and the `phase2i` backfill are concerns. Also it applies `schema.sql` first which re-narrows `user_preferences_theme_check` to `('midnight','aurora','ember')`, then `phase2.sql` widens it. OK in same combined query if order preserved. But `schema.sql` `drop policy if exists user_preferences_theme_check`... it's a constraint not policy. `schema.sql` has `add constraint user_preferences_theme_check check (...)`; if already exists `drop constraint`? `schema.sql` does `create table if not exists user_preferences (... check...)`. `if not exists` table exists → no change; then phase2 drops & widens. But `schema.sql` itself has `drop policy if exists`. Does `schema.sql` `add constraint user_preferences_theme_check` unconditionally? No; only inside `create table`. On existing table `create table if not exists` no-op. Good. But re-applying `schema.sql` after widening would not re-narrow. OK.

## 8. Exact mismatches

### Missing tables (4)

1. `public.saved_exercises`
2. `public.exercise_history`
3. `public.personal_routines`
4. `public.sync_state`

### Missing columns (3 required; + app-required from `phase2i.sql`)

1. `activity_sessions.sets` (jsonb, not null, default `[]`)
2. `activity_sessions.client_id` (text)
3. `activity_sessions.updated_at` (timestamptz, not null, default now())
Plus `phase2i` adds `exercise_history.client_id/session_id/updated_at`, `personal_routines.client_id/deleted_at`, and indexes; app + `phase2i` require them. Prepared SQL includes them.

### Conflicting constraint

`user_preferences_theme_check` currently `check (theme in ('midnight','aurora','ember'))`, but app sends `light/dark/system`. `theme` default `midnight`. App `normalizeTheme` maps unknown→`system`. Widen to include `('light','dark','system','midnight','aurora','ember')`. Do not modify existing rows. (Optionally `set default 'system'` to match app; see plan.)

### Ownership / RLS

New tables must `enable row level security` + owner `for all to authenticated using (user_id=auth.uid()) with check(user_id=auth.uid())`, grants `to authenticated`, nothing `to anon`, not `force row level security` permissive. `saved_exercises` ownership `user_id`; `exercise_history` `user_id`; `personal_routines` `user_id`; `sync_state` `user_id`.

### Foreign keys

`references public.users(id) on delete cascade`. No new FK to `activity_types`. No FK from `exercise_history.session_id` (it's `text`, not FK; session id is app-level). No FK on `exercise_id`.

### Existing objects already present

- All base tables `schema.sql`. `activity_sessions` base columns. `activity_sessions_user_date_idx`. `activity_types` incl `strength-learning`. `user_preferences` + `preferences own`. `users` + `users read/update`. `auth.users` trigger. RPCs `award_xp`,`complete_quest`,`metric_value`. `user_preferences_theme_check` (narrow). `activity_sessions` own RLS. etc.

### Applied migrations

`schema.sql` applied. `phase2.sql` **not applied** (4 tables absent; theme not widened; and repo file invalid anyway). `phase2i.sql` **not applied** (3 columns absent; theme not widened; phase2i-only columns absent on `exercise_history`/`personal_routines`, but those tables absent). No ledger.

## 9. Idempotency & destructiveness verdict

Prepared migration in `PHASE_2K_MIGRATION_SQL.md`: safe to re-run; preserves existing data; does not drop tables/columns; does not disable RLS; does not delete; does not modify existing rows; does not add permissive policies. The repo `phase2i.sql` as committed includes a backfill `UPDATE` and a `PY` in `phase2.sql`; the safe prepared SQL corrects both. `apply-schema.mjs` is currently unusable until `PY` is removed. No live schema change is performed.
