# GymQuest — Phase 2K prepared migration SQL

Date: 2026-12-05
Baseline commit: `8b305ef`
Status: **PREPARED, NOT APPLIED.** This document does not modify the live database. Apply only with explicit user authorization, after backup, on staging first. See `PHASE_2K_MIGRATION_PLAN.md`.

This SQL is **additive and non-destructive**, **repeatable**, preserves existing data, does not drop tables/columns, does not disable RLS, does not delete, does not modify existing rows, does not add permissive policies. It corrects two repo defects relative to the committed `phase2.sql`/`phase2i.sql`: a trailing `PY`, and a `UPDATE ... exercise_history` backfill. The app-required `phase2i` columns are included.

## Safe prepared migration

```sql
-- GymQuest Phase 2K prepared safe migration. NOT APPLIED.
-- Additive, idempotent, preserves existing data. Requires explicit authorization.
-- For every new table: revoke all from anon, public; grant CRUD to authenticated only.
-- Keeps RLS enabled + ownership policies. Does not disable RLS, grant anon, or add permissive policies.
-- Run once in a single transaction in Supabase SQL Editor after backup.

begin;

-- ---------------------------------------------------------------------------
-- 1. saved_exercises
-- ---------------------------------------------------------------------------
create table if not exists public.saved_exercises (
  user_id    uuid not null references public.users(id) on delete cascade,
  exercise_id text not null,
  saved_at   timestamptz not null default now(),
  primary key (user_id, exercise_id)
);
create index if not exists saved_exercises_user_idx
  on public.saved_exercises (user_id, saved_at desc);

alter table public.saved_exercises enable row level security;

drop policy if exists "saved exercises own" on public.saved_exercises;
create policy "saved exercises own" on public.saved_exercises
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.saved_exercises from anon, public;
grant select, insert, update, delete on public.saved_exercises to authenticated;

-- ---------------------------------------------------------------------------
-- 2. exercise_history
-- ---------------------------------------------------------------------------
create table if not exists public.exercise_history (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users(id) on delete cascade,
  exercise_id  text not null,
  performed_at timestamptz not null default now(),
  sets         int not null default 0 check (sets >= 0),
  reps         int not null default 0 check (reps >= 0),
  weight       numeric not null default 0 check (weight >= 0),
  unit         text not null default 'kg' check (unit in ('kg','lb')),
  note         text,
  session_id   text,
  client_id    text,
  updated_at   timestamptz not null default now()
);
create index if not exists exercise_history_user_exercise_idx
  on public.exercise_history (user_id, exercise_id, performed_at desc);
create index if not exists exercise_history_user_performed_idx
  on public.exercise_history (user_id, performed_at desc);
create unique index if not exists exercise_history_user_client_idx
  on public.exercise_history (user_id, client_id) where client_id is not null;

alter table public.exercise_history enable row level security;

drop policy if exists "exercise history own" on public.exercise_history;
create policy "exercise history own" on public.exercise_history
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.exercise_history from anon, public;
grant select, insert, update, delete on public.exercise_history to authenticated;

-- NOTE: repo phase2i.sql has `update ... set session_id=note ...`. Omitted for safety.

-- ---------------------------------------------------------------------------
-- 3. personal_routines
-- ---------------------------------------------------------------------------
create table if not exists public.personal_routines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  description text default '',
  exercises   jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  client_id   text,
  deleted_at  timestamptz
);
create index if not exists personal_routines_user_idx
  on public.personal_routines (user_id, updated_at desc);
create unique index if not exists personal_routines_user_client_idx
  on public.personal_routines (user_id, client_id) where client_id is not null;

alter table public.personal_routines enable row level security;

drop policy if exists "personal routines own" on public.personal_routines;
create policy "personal routines own" on public.personal_routines
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.personal_routines from anon, public;
grant select, insert, update, delete on public.personal_routines to authenticated;

-- ---------------------------------------------------------------------------
-- 4. sync_state
-- ---------------------------------------------------------------------------
create table if not exists public.sync_state (
  user_id        uuid primary key references public.users(id) on delete cascade,
  last_synced_at timestamptz,
  pending_count  int not null default 0 check (pending_count >= 0),
  updated_at     timestamptz not null default now()
);

alter table public.sync_state enable row level security;

drop policy if exists "sync state own" on public.sync_state;
create policy "sync state own" on public.sync_state
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.sync_state from anon, public;
grant select, insert, update, delete on public.sync_state to authenticated;

-- ---------------------------------------------------------------------------
-- 5. activity_sessions: Phase 2I safe column additions (no data rewrite of old cols)
-- ---------------------------------------------------------------------------
alter table public.activity_sessions
  add column if not exists sets jsonb not null default '[]'::jsonb;
alter table public.activity_sessions
  add column if not exists client_id text;
alter table public.activity_sessions
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists activity_sessions_user_client_idx
  on public.activity_sessions (user_id, client_id) where client_id is not null;
create index if not exists activity_sessions_user_updated_idx
  on public.activity_sessions (user_id, updated_at desc);

-- NOTE: adding `not null ... default` fills existing rows with the default; not data loss.
-- NOTE: no `update public.activity_sessions ...`; existing rows untouched.

-- ---------------------------------------------------------------------------
-- 6. user_preferences theme constraint: support app values, keep legacy, no data change
-- ---------------------------------------------------------------------------
-- Fails safely if any row has a theme outside the widened set; does not modify data.
alter table public.user_preferences
  drop constraint if exists user_preferences_theme_check;
alter table public.user_preferences
  add constraint user_preferences_theme_check
  check (theme in ('light','dark','system','midnight','aurora','ember'));

-- OPTIONAL (not applied): match app default `system`. Does not modify existing rows.
-- alter table public.user_preferences alter column theme set default 'system';

commit;
```

## Corrected repo defects vs committed migrations

1. Removes trailing `PY` that makes `supabase/migrations/phase2.sql` invalid SQL and breaks `scripts/apply-schema.mjs`.
2. Omits `update public.exercise_history set session_id = note where session_id is null and note is not null;` (`phase2i.sql` backfill) to satisfy "no data modification". On live, `exercise_history` is absent/empty so it is a no-op there; on a populated DB it would modify rows. Add separately + review if desired.
3. Includes app-required `phase2i` extras (`exercise_history.client_id/session_id/updated_at`, `personal_routines.client_id/deleted_at`, `activity_sessions` indexes) and matching `phase2` RLS/grants, so a single safe migration need not rely on the invalid `phase2.sql` + backfill `phase2i.sql`.
4. `user_preferences_theme_check` widened to `('light','dark','system','midnight','aurora','ember')`; existing `midnight` rows preserved; app `normalizeTheme` maps unknown→`system`.
5. **Explicit `revoke all on public.<table> from anon, public;` before `grant select, insert, update, delete to authenticated;` for every new table.** Keeps RLS enabled + ownership policies; no `anon`, no `public`, no `using(true)`, no permissive policy, no `disable row level security`, no data change. `service_role` is not revoked.

## Re-applying repo files instead (only after review)

If the user prefers repo migrations over the SQL above:

```bash
# 1. Remove stray PY from supabase/migrations/phase2.sql
# 2. Review phase2i.sql backfill UPDATE; remove or accept it
# 3. Export PAT locally (do not paste in chat): SUPABASE_ACCESS_TOKEN=sbpat_...
# 4. Only with explicit authorization:
SUPABASE_ACCESS_TOKEN=... pnpm setup:db
```

`apply-schema.mjs` also re-applies `schema.sql` and verifies base tables. It is not run in Phase 2K.
