-- Phase 2I: complete the cloud synchronisation data model.
--
-- Goals:
--   * workout sessions keep their sets (they were being discarded server-side);
--   * every client-created record has a stable client id so retries are idempotent;
--   * lists can be paginated and merged by (updated_at, client_id);
--   * routines get a tombstone so a delete on one device cannot be resurrected by
--     hydration on another.
--
-- Safe to run repeatedly: every statement is guarded.

-- ---------------------------------------------------------------------------
-- Workout sessions
-- ---------------------------------------------------------------------------
alter table public.activity_sessions
  add column if not exists sets jsonb not null default '[]'::jsonb;
alter table public.activity_sessions
  add column if not exists client_id text;
alter table public.activity_sessions
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists activity_sessions_user_client_idx
  on public.activity_sessions (user_id, client_id)
  where client_id is not null;

create index if not exists activity_sessions_user_updated_idx
  on public.activity_sessions (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- Exercise history
-- ---------------------------------------------------------------------------
alter table public.exercise_history
  add column if not exists client_id text;
alter table public.exercise_history
  add column if not exists session_id text;
alter table public.exercise_history
  add column if not exists updated_at timestamptz not null default now();

-- Older rows stored the session id in `note`. Copy it across once.
update public.exercise_history
  set session_id = note
  where session_id is null and note is not null;

create unique index if not exists exercise_history_user_client_idx
  on public.exercise_history (user_id, client_id)
  where client_id is not null;

create index if not exists exercise_history_user_performed_idx
  on public.exercise_history (user_id, performed_at desc);

-- ---------------------------------------------------------------------------
-- Personal routines
-- ---------------------------------------------------------------------------
alter table public.personal_routines
  add column if not exists client_id text;
alter table public.personal_routines
  add column if not exists deleted_at timestamptz;

create unique index if not exists personal_routines_user_client_idx
  on public.personal_routines (user_id, client_id)
  where client_id is not null;

-- ---------------------------------------------------------------------------
-- Preferences: keep the app's three theme values valid alongside legacy ones.
-- ---------------------------------------------------------------------------
alter table public.user_preferences drop constraint if exists user_preferences_theme_check;
alter table public.user_preferences
  add constraint user_preferences_theme_check
  check (theme in ('light', 'dark', 'system', 'midnight', 'aurora', 'ember'));

-- RLS already covers these rows via the policies created in phase2.sql. Adding
-- columns does not change row visibility, so no policy changes are required.
