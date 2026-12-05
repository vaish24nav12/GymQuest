# GymQuest — Phase 2K migration plan

Date: 2026-12-05
Baseline commit: `8b305ef`
Status: **PREPARED, NOT APPLIED.** Requires explicit user authorization and a human executor. No live schema change has been made.

## 1. Objective

Bring the live Supabase `public` schema into safe compatibility with GymQuest while preserving every existing user record, preference, session, constraint that is still valid, index, RLS setting, and ownership relationship.

## 2. Approaches considered

1. **Minimal additive migration (recommended).** Create only missing objects; `add column if not exists`; widen `user_preferences_theme_check`; re-assert RLS + owner policies on new tables; re-apply nothing destructive. Non-destructive, repeatable, reviewable. App-already-satisfied schema stays untouched.
2. **Re-run repo `apply-schema.mjs`.** Re-applies full `schema.sql` + `phase2.sql` + `phase2i.sql`. Blocked today by stray `PY` in `phase2.sql`, no `SUPABASE_ACCESS_TOKEN`, and re-applies base schema. Not recommended until `PY` removed and reviewed; harness would not run it anyway.
3. **Apply `phase2.sql` + `phase2i.sql` manually in SQL editor.** Closer to repo, but `PY` and `phase2i` backfill need review. Approach 1 produces cleaned equivalent SQL.
4. **Recreate tables / reset DB.** Rejected. Destructive; violates preserve-data and no-reset.

**Choice: Approach 1.** Exact SQL in `docs/PHASE_2K_MIGRATION_SQL.md`. Recommend fixing `phase2.sql` `PY` in a separate trivial commit, but apply prepared SQL rather than `apply-schema.mjs`.

## 3. Prerequisites

- Explicit user authorization for a live schema change (Phase 2K says do not apply without it). This plan does not grant it.
- Target **staging** project first; production only after staging verification. Do not reset.
- A fresh full backup / snapshot before applying. `pg_dump` or Supabase backups. Confirm restore path.
- `SUPABASE_ACCESS_TOKEN` (PAT) or SQL Editor access for a human; **not** service-role. Service-role bypasses RLS and cannot run DDL via PostgREST. Never print/commit it.
- Confirm you are on the intended project ref. Do not expose it in chat/commits.
- Review the PostgreSQL version. `gen_random_uuid()`, `jsonb`, `timestamptz`, `create index concurrently` considerations. The prepared SQL uses `gen_random_uuid()` (PG13+) and `create index` (not `concurrently`, safe inside a transaction).
- Confirm no other migration in flight.

## 4. Pre-checks (read-only; run before applying)

```sql
-- tables absent?
select to_regclass('public.saved_exercises') as saved_exercises,
       to_regclass('public.exercise_history') as exercise_history,
       to_regclass('public.personal_routines') as personal_routines,
       to_regclass('public.sync_state') as sync_state;

-- columns absent?
select column_name from information_schema.columns
where table_schema='public' and table_name='activity_sessions'
  and column_name in ('sets','client_id','updated_at');

-- existing theme check + invalid rows?
select pg_get_constraintdef(oid) from pg_constraint where conname='user_preferences_theme_check';
select theme, count(*) from public.user_preferences group by theme order by 1;

-- no value would violate widened check
select count(*) from public.user_preferences
where theme not in ('light','dark','system','midnight','aurora','ember');

-- ownership FK target
select to_regclass('public.users') as users, to_regclass('auth.users') as auth_users;

-- activity type target for app
select count(*) from public.activity_types where id='strength-learning';

-- RLS currently on for activity_sessions + user_preferences
select relname, relrowsecurity from pg_class
where oid in ('public.activity_sessions'::regclass,'public.user_preferences'::regclass);
```

If `select count(*) ... where theme not in (...)` returns > 0, stop; do not `ADD CONSTRAINT` until those rows are reviewed. If `strength-learning` count is 0, stop (app writes would fail FK). If RLS is off on existing tables, that is a separate security issue; this migration does **not** fix it silently, but note it.

## 5. Ordered steps (human executor)

1. Snapshot/backup. Record current `user_preferences_theme_check` def, existing policy names, and counts.
2. Open a **single SQL Editor session**. Run `docs/PHASE_2K_MIGRATION_SQL.md` contents **verbatim** (it is wrapped in `BEGIN; ... COMMIT;`). Do **not** run repo `phase2.sql` until `PY` is removed; do **not** run `apply-schema.mjs` as-is.
3. Confirm `COMMIT` and no error. If any statement errors, Postgres rolls back; re-read state; do not retry blindly.
4. Run verification in `PHASE_2K_VERIFICATION_PLAN.md`.
5. Only then re-run Phase 2J/2K live probes. Do not reset queued offline ops.

## 6. What changes

**Adds** 4 tables + columns + indexes + RLS policies + grants; **adds** 3 columns + indexes on `activity_sessions`; **widens** `user_preferences_theme_check`. **Preserves** all existing rows. **Optional** `alter table public.user_preferences alter column theme set default 'system';` — matches app `ThemeMode` default `system`, does not modify existing rows; **not in core SQL**. **Optional** legacy `'midnight'` remains valid; app `normalizeTheme` maps it.

## 7. What does NOT change

- No `drop table`, `drop column`, `truncate`, `delete`, `update` of existing data, no `disable row level security`, no `drop constraint` other than `user_preferences_theme_check` re-add, no `drop policy` on existing non-Phase-2 tables.
- `activity_sessions` existing columns/index `activity_sessions_user_date_idx` preserved. Base schema untouched. RLS not weakened. `auth.users` trigger untouched. Service-role app behaviour unchanged (still server-only; ownership filters in routes remain).

## 8. Idempotency / repeatability

Core SQL safe to re-run: `create table if not exists`; `add column if not exists`; `create index if not exists`; `drop policy if exists` + `create policy`; `drop constraint if exists` + `add constraint`. Re-running after success is a no-op. No `if not exists` on `add constraint`, but `drop constraint if exists` precedes it.

## 9. Rollback considerations

**Safe rollback (no data lost) — reverse order, in a transaction:**

```sql
-- reverse policies
drop policy if exists "saved exercises own" on public.saved_exercises; ...
-- restore narrow theme check (only if re-adding would not violate existing rows!)
alter table public.user_preferences drop constraint if exists user_preferences_theme_check;
alter table public.user_preferences add constraint user_preferences_theme_check check (theme in ('midnight','aurora','ember'));
```

**Dangerous rollback — NOT recommended; destroys data created after apply:**

```sql
-- These drop tables/columns; will lose saved exercises, history, routines, sync, and Phase2I data.
-- Only after backup + explicit authorization. NOT part of prepared safe migration.
drop table if exists public.sync_state; drop table if exists public.personal_routines;
drop table if exists public.exercise_history; drop table if exists public.saved_exercises;
alter table public.activity_sessions drop column if exists sets;
alter table public.activity_sessions drop column if exists client_id;
alter table public.activity_sessions drop column if exists updated_at;
```

Restoring `user_preferences_theme_check` to narrow `('midnight','aurora','ember')` after the app wrote `light/dark/system` would make `ADD CONSTRAINT` **fail** (and app writes would then fail `23514`). Safe rollback requires first reviewing/mapping those rows; **do not `UPDATE` user data** without authorization. Prefer restoring to the widened set.

## 10. Human-readable execution procedure

1. **Do not run now.** Require explicit authorization + backup.
2. Prefer **staging**.
3. Supabase Dashboard → **SQL Editor** → New query → paste `docs/PHASE_2K_MIGRATION_SQL.md` SQL block → **Run**.
   Or CLI (with PAT exported, not pasted in chat): `supabase db query --linked ...` / `psql "$DATABASE_URL" -f prepared.sql`. `apply-schema.mjs` only after `PY` removed; it applies more than this.
4. Expect `BEGIN` / `COMMIT`, no errors.
5. Run verification SQL + isolated-account API tests. Never run verification writes against existing user rows; use disposable test accounts + rows and delete only those test rows.
6. Publish a code note. No app code change is required by schema (app already writes these columns); Phase 2J B2–B9 remain app defects independent of schema.
