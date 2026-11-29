-- GymQuest Phase 2 migration: saved exercises, exercise history, personal routines, sync metadata.
-- Safe to apply to an existing database created from schema.sql.

create table if not exists public.saved_exercises (
  user_id uuid not null references public.users(id) on delete cascade,
  exercise_id text not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);
create index if not exists saved_exercises_user_idx on public.saved_exercises (user_id, saved_at desc);

create table if not exists public.exercise_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  exercise_id text not null,
  performed_at timestamptz not null default now(),
  sets int not null default 0 check (sets >= 0),
  reps int not null default 0 check (reps >= 0),
  weight numeric not null default 0 check (weight >= 0),
  unit text not null default 'kg' check (unit in ('kg','lb')),
  note text
);
create index if not exists exercise_history_user_exercise_idx on public.exercise_history (user_id, exercise_id, performed_at desc);

create table if not exists public.personal_routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text default '',
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists personal_routines_user_idx on public.personal_routines (user_id, updated_at desc);

create table if not exists public.sync_state (
  user_id uuid primary key references public.users(id) on delete cascade,
  last_synced_at timestamptz,
  pending_count int not null default 0 check (pending_count >= 0),
  updated_at timestamptz not null default now()
);

-- Fix theme constraint to match the app's light/dark/system values.
alter table public.user_preferences drop constraint if exists user_preferences_theme_check;
alter table public.user_preferences
  add constraint user_preferences_theme_check check (theme in ('light','dark','system','midnight','aurora','ember'));

-- RLS
alter table public.saved_exercises enable row level security;
alter table public.exercise_history enable row level security;
alter table public.personal_routines enable row level security;
alter table public.sync_state enable row level security;

drop policy if exists "saved exercises own" on public.saved_exercises;
create policy "saved exercises own" on public.saved_exercises for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "exercise history own" on public.exercise_history;
create policy "exercise history own" on public.exercise_history for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "personal routines own" on public.personal_routines;
create policy "personal routines own" on public.personal_routines for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "sync state own" on public.sync_state;
create policy "sync state own" on public.sync_state for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.saved_exercises to authenticated;
grant select, insert, update, delete on public.exercise_history to authenticated;
grant select, insert, update, delete on public.personal_routines to authenticated;
grant select, insert, update, delete on public.sync_state to authenticated;
PY