# GymQuest — Phase 2K post-migration verification plan

Date: 2026-12-05
Baseline commit: `8b305ef`
Status: **PLAN ONLY.** No migration has been applied; these tests run **after** explicit authorization + apply on a backup'd staging project. Use **isolated disposable test accounts** and only test rows. **Never test against existing user records. Never perform destructive operations on existing data.**

## 1. Isolated accounts

- Create two new auth users (Admin API `POST /auth/v1/admin/users` with `email_confirm:true`) e.g. `gq.phase2k.a.<ts>@example.com`, `gq.phase2k.b.<ts>@example.com`. Isolated; no real user.
- Or `supabase.auth.signUp` + confirm.
- Sign in to get two JWTs (`role=authenticated`, `sub=<user id>`).
- Cleanup at end: delete test rows created, then delete test users. Never delete a real user.

## 2. SQL verification (run as a privileged read-only user; then as authenticated tests)

### Required tables exist

```sql
select to_regclass('public.saved_exercises'),
       to_regclass('public.exercise_history'),
       to_regclass('public.personal_routines'),
       to_regclass('public.sync_state');  -- none null
```

### Required columns exist

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema='public' and table_name='activity_sessions'
  and column_name in ('sets','client_id','updated_at');  -- 3 rows
```
`sets` jsonb not null default `'[]'`; `client_id` text null; `updated_at` timestamptz not null default `now()`.

Phase2i extras: `exercise_history.client_id/session_id/updated_at`, `personal_routines.client_id/deleted_at`.

### Correct theme constraint

```sql
select pg_get_constraintdef(oid) from pg_constraint where conname='user_preferences_theme_check';
```
Accepts `light,dark,system,midnight,aurora,ember`; not null. And `select theme from public.user_preferences;` rows valid. `user_preferences_theme_check` exists once.

### Indexes

```sql
select indexname, indexdef from pg_indexes
where schemaname='public' and tablename in
 ('saved_exercises','exercise_history','personal_routines','sync_state','activity_sessions','user_preferences');
```
Expect: `saved_exercises_pkey`, `saved_exercises_user_idx`; `exercise_history_pkey`, `exercise_history_user_exercise_idx`, `exercise_history_user_performed_idx`, `exercise_history_user_client_idx` (partial `client_id is not null`); `personal_routines_pkey`, `personal_routines_user_idx`, `personal_routines_user_client_idx`; `sync_state_pkey`; `activity_sessions_user_date_idx`, `activity_sessions_user_client_idx`, `activity_sessions_user_updated_idx`; no duplicate same-name index.

### Foreign keys

```sql
select conname, conrelid::regclass, confrelid::regclass, pg_get_constraintdef(oid)
from pg_constraint where contype='f' and conrelid::regclass::text like 'public.%' order by 1;
```
New tables FK `user_id → public.users(id) on delete cascade`. `activity_sessions.user_id` existing. `type_id→activity_types`. No FK `exercise_id`, no FK `session_id`.

### RLS enabled + ownership policies

```sql
select relname, relrowsecurity
from pg_class
where oid in (
  'public.saved_exercises'::regclass,
  'public.exercise_history'::regclass,
  'public.personal_routines'::regclass,
  'public.sync_state'::regclass,
  'public.activity_sessions'::regclass,
  'public.user_preferences'::regclass
);
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname='public'
 and tablename in ('saved_exercises','exercise_history','personal_routines','sync_state','activity_sessions','user_preferences');
```
Expected result: `relrowsecurity = true` for all six tables.
- one `... own` / `preferences own` per new table + `activity_sessions own` + `preferences own`.
- `roles={authenticated}`; `cmd=ALL`; `qual` and `with_check` `(user_id = auth.uid())` (preferences `user_id = auth.uid()`). No `true`. No `anon`/`public`. No duplicate same-name policy. `preferences own` not duplicated.

### Grants

```sql
select
  t.table_name,
  r.role_name,
  p.privilege_type,
  has_table_privilege(
    r.role_name,
    'public.' || t.table_name,
    p.privilege_type
  ) as allowed
from (
  values
    ('saved_exercises'),
    ('exercise_history'),
    ('personal_routines'),
    ('sync_state'),
    ('activity_sessions'),
    ('user_preferences')
) as t(table_name)
cross join (
  values ('anon'), ('authenticated')
) as r(role_name)
cross join (
  values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')
) as p(privilege_type)
order by t.table_name, r.role_name, p.privilege_type;
```
Expected results:
- `anon` has no effective table privileges on the listed tables (`allowed = false` for every `anon` row). `has_table_privilege` includes privileges inherited from `PUBLIC`, so this catches `PUBLIC` grants that `information_schema.role_table_grants` would miss. No `grant ... to anon`, no `to public`.
- `authenticated` has required CRUD on the four new tables (`saved_exercises`, `exercise_history`, `personal_routines`, `sync_state`): `SELECT/INSERT/UPDATE/DELETE = true`.
- Existing `activity_sessions` and `user_preferences` are checked against their intended existing configuration, not blindly changed. (Base schema grants `authenticated` CRUD on `activity_sessions` and `preferences own`; this migration does not revoke or grant on those tables. Confirm current `allowed` values match existing policy; do not infer a regression.)

Ownership policies are checked separately in `pg_policies` above; table privileges alone do not bypass RLS.

### Theme default

```sql
select column_default, is_nullable from information_schema.columns
where table_schema='public' and table_name='user_preferences' and column_name='theme';
```
Not null; default `'midnight'` (or `'system'` if optional applied). App `normalizeTheme`.

## 3. Application API verification (as isolated test account A, then B)

Use PostgREST with publishable key + user JWT (and/or app API with cookie). **Only test-created rows.**

### `saved_exercises`

- A insert `{user_id: A, exercise_id:'phase2k-test'}` → allowed. A insert `{user_id: B,...}` → `42501`.
- A select own → sees test; A `eq user_id=B` → 0; B select A's id → 0.
- A update own → ok; A update B's → 0 rows. A delete own → ok; A delete B's → 0 rows. anon → denied/0.
- App `POST /api/saved-exercises {exerciseId,saved}` roundtrip; `GET`; toggle false; no `PGRST205`.

### `exercise_history`

- A insert row incl `session_id`,`client_id`,`sets`,`reps`,`weight`,`unit`,`performed_at`,`note`,`updated_at` → allowed. `client_id` reuse by A → app duplicate / unique; B can reuse same `client_id` (partial unique per user). A spoof `user_id=B` → `42501`.
- Cross-user read/update/delete 0. anon denied. `POST /api/exercise-history`, `GET` paginated; no `42703`.
- `sets>=0`, `reps>=0`, `weight>=0`, `unit in kg/lb` enforced.

### `personal_routines`

- A insert `{user_id,name,exercises:[],...}`; `name` 1..80; `client_id`. A update own; soft `deleted_at`; cross-user 0; anon denied.
- `POST/GET/DELETE /api/routines`; `GET` includes tombstones; no `PGRST205`. `id` uuid.

### `sync_state`

- A insert/update own `{user_id,last_synced_at,pending_count,updated_at}`; `pending_count>=0`. A read own. Cross-user 0. anon denied. No app route required.

### `activity_sessions` Phase2I

- A insert `{user_id,type_id:'strength-learning',title,duration_seconds,started_at,ended_at,source,note,sets:[...],client_id,updated_at}` → no `42703`. `sets` jsonb. `client_id` retry unions sets (app) + unique `(user_id,client_id)`. `updated_at` updated.
- Cross-user 0; anon denied; existing RLS intact. `GET /api/workout-sessions` 200; `POST` no `column activity_sessions.sets does not exist`. Existing rows `sets='[]'`.
- `duration_seconds` 0..10800; `source` timer|manual|integration; `type_id` `strength-learning`.

### `user_preferences` theme

- As A: `POST /api/preferences {theme:'light'}` → 200; `theme:'dark'` → 200; `theme:'system'` → 200. GET returns it. B independent.
- `theme:'bogus'` → app 400 `INVALID_INPUT`.
- DB rejects `theme` not in list `23514`. `midnight/aurora/ember` still accepted. `null` rejected.
- `soundEnabled/reducedMotion/quietHours` unaffected.

### Unauthenticated denial

- No cookie/no JWT: PostgREST `anon` → 0 rows/`42501` on all above. App routes 401 (and proxy 307 noted; not permissive). No anon grant.

### Cross-user denial (two test accounts)

- A cannot read B's rows. A cannot insert with `user_id=B` (`42501`). A cannot update/delete B's rows (0 affected; B row unchanged). B reads own after A attempts.

### Non-destructive re-run

- Re-apply prepared SQL; still no error; no data lost; `SELECT count(*)` on existing user data unchanged.

## 4. Regression

After schema applied + verification, **re-run Phase 2J live probes** (RLS matrix, API checks, cross-device, offline replay, E2E live) and **Phase 2K checks**. Local `pnpm typecheck`, `pnpm test`, `pnpm build` unaffected by live schema; run after any repo change.

## 5. Not claimed

Until steps 1-4 actually run against applied schema, do **not** claim live schema repaired. Phase 2K delivers **prepared, not applied**. Phase 2J `NOT READY` stands until re-verified.
