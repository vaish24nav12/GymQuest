-- GymQuest — normalized schema, RLS, and transaction-safe server-side rewards.
-- Apply with: supabase db push   (or paste into the Supabase SQL editor).
-- Every reward decision lives in the database; the client is never trusted.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Progression configuration
-- ---------------------------------------------------------------------------
create table if not exists public.levels (
  level       int primary key check (level between 1 and 999),
  xp_required int not null check (xp_required > 0),
  title       text not null
);

insert into public.levels (level, xp_required, title)
select
  n,
  least(5000, round(100 * power(1.12, n - 1)))::int,
  case
    when n >= 50 then 'Legendary Adventurer'
    when n >= 30 then 'Champion'
    when n >= 20 then 'Trailblazer'
    when n >= 10 then 'Quest Seeker'
    when n >= 5 then 'Explorer'
    else 'New Adventurer'
  end
from generate_series(1, 200) as n
on conflict (level) do nothing;

create table if not exists public.quest_categories (
  id          text primary key,
  name        text not null,
  description text
);

insert into public.quest_categories (id, name) values
  ('daily', 'Daily'), ('weekly', 'Weekly'), ('learning', 'Learning'),
  ('movement', 'Movement'), ('wellness', 'Wellness'),
  ('exploration', 'Exploration'), ('community', 'Community')
on conflict do nothing;

create table if not exists public.activity_types (
  id text primary key, name text not null
);
insert into public.activity_types (id, name) values
  ('walk', 'Walking'), ('mobility', 'Mobility'), ('strength-learning', 'Strength learning'),
  ('cardio-learning', 'Cardio learning'), ('flexibility', 'Flexibility'),
  ('balance', 'Balance'), ('recovery', 'Recovery'), ('wellness', 'Wellness'),
  ('learning', 'Learning')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Identity and profile
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null check (char_length(username) between 2 and 32),
  email      text,
  bio        text default '' check (char_length(bio) <= 140),
  level      int not null default 1 references public.levels(level),
  total_xp   int not null default 0 check (total_xp >= 0),
  avatar     jsonb not null default '{"style":"c-style-1","outfit":"c-outfit-1","accessory":"c-acc-1","aura":"c-aura-1","theme":"midnight"}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id       uuid primary key references public.users(id) on delete cascade,
  sound_enabled boolean not null default true,
  reduced_motion boolean not null default false,
  quiet_hours   boolean not null default true,
  notifications jsonb not null default '{"quests":true,"achievements":true,"community":true,"friends":true,"summary":false}'::jsonb,
  privacy       jsonb not null default '{"publicProfile":false,"showActivity":false,"showAchievements":true,"allowFriendRequests":true,"locationSharing":false,"restrictedMode":false}'::jsonb,
  accessibility_needs text[] not null default '{}',
  theme         text not null default 'midnight' check (theme in ('midnight','aurora','ember')),
  updated_at    timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, username, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Quest catalogue and user quest lifecycle
-- ---------------------------------------------------------------------------
create table if not exists public.quests (
  id              uuid primary key default gen_random_uuid(),
  category_id     text not null references public.quest_categories(id),
  title           text not null check (char_length(title) <= 120),
  description     text not null,
  difficulty      text not null check (difficulty in ('gentle','light','balanced')),
  xp_reward       int not null check (xp_reward between 1 and 60),
  duration_minutes int not null check (duration_minutes between 1 and 180),
  icon            text not null default 'Sparkles',
  instructions    jsonb not null default '[]'::jsonb,
  safety_note     text,
  schedule        text not null check (schedule in ('daily','weekly','once')),
  cooldown_hours  int check (cooldown_hours between 1 and 720),
  tags            text[] not null default '{}',
  active          boolean not null default true
);

create table if not exists public.user_quests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users(id) on delete cascade,
  quest_id     uuid not null references public.quests(id),
  state        text not null check (state in ('available','active','completed','expired')),
  day          date not null default current_date,
  started_at   timestamptz,
  completed_at timestamptz,
  expires_at   timestamptz,
  unique (user_id, quest_id, day)
);
create index if not exists user_quests_user_state_idx on public.user_quests (user_id, state, day desc);

-- ---------------------------------------------------------------------------
-- Activities, sessions and rewards
-- ---------------------------------------------------------------------------
create table if not exists public.activities (
  id           uuid primary key default gen_random_uuid(),
  type_id      text not null references public.activity_types(id),
  name         text not null,
  description  text not null,
  instructions jsonb not null default '[]'::jsonb,
  equipment    text,
  modifications text,
  safety       text,
  tip          text,
  difficulty   text not null default 'Beginner'
);

create table if not exists public.activity_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users(id) on delete cascade,
  type_id          text not null references public.activity_types(id),
  title            text not null,
  duration_seconds int not null check (duration_seconds between 0 and 10800),
  started_at       timestamptz not null default now(),
  ended_at         timestamptz not null default now(),
  source           text not null check (source in ('timer','manual','integration')),
  note             text
);
create index if not exists activity_sessions_user_date_idx on public.activity_sessions (user_id, started_at desc);

create table if not exists public.xp_transactions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.users(id) on delete cascade,
  amount          int not null check (amount between 0 and 60),
  reason          text not null,
  reference_id    text,
  idempotency_key text unique,
  date_key        date not null default current_date,
  created_at      timestamptz not null default now()
);
create index if not exists xp_transactions_user_day_idx on public.xp_transactions (user_id, date_key desc);

create table if not exists public.rest_days (
  user_id uuid not null references public.users(id) on delete cascade,
  day     date not null default current_date,
  primary key (user_id, day)
);

create table if not exists public.achievements (
  id         text primary key,
  name       text not null,
  description text not null,
  icon       text not null,
  rarity     text not null check (rarity in ('common','uncommon','rare','legendary')),
  reward_xp  int not null check (reward_xp between 0 and 60),
  criteria   jsonb not null
);

create table if not exists public.user_achievements (
  user_id        uuid not null references public.users(id) on delete cascade,
  achievement_id text not null references public.achievements(id),
  unlocked_at    timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table if not exists public.cosmetics (
  id       text primary key,
  kind     text not null check (kind in ('avatarStyle','outfit','accessory','aura','expression','backdrop','theme')),
  name     text not null,
  color    text not null,
  icon     text not null,
  unlock   jsonb not null,
  premium  boolean not null default false
);

create table if not exists public.user_cosmetics (
  user_id     uuid not null references public.users(id) on delete cascade,
  cosmetic_id text not null references public.cosmetics(id),
  equipped    boolean not null default false,
  acquired_at timestamptz not null default now(),
  primary key (user_id, cosmetic_id)
);

-- ---------------------------------------------------------------------------
-- Social layer
-- ---------------------------------------------------------------------------
create table if not exists public.friends (
  user_id    uuid not null references public.users(id) on delete cascade,
  friend_id  uuid not null references public.users(id) on delete cascade,
  status     text not null default 'accepted' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create table if not exists public.community_challenges (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text not null,
  category_id text references public.quest_categories(id),
  goal        int not null check (goal between 1 and 100),
  icon        text not null default 'Target',
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz not null
);

create table if not exists public.challenge_participants (
  challenge_id uuid not null references public.community_challenges(id) on delete cascade,
  user_id      uuid not null references public.users(id) on delete cascade,
  progress     int not null default 0 check (progress >= 0),
  joined_at    timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create table if not exists public.community_posts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.users(id) on delete cascade,
  kind        text not null check (kind in ('achievement','quest','learning','message')),
  body        text not null check (char_length(body) between 1 and 600),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists community_posts_created_idx on public.community_posts (created_at desc);

create table if not exists public.post_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  emoji   text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, emoji)
);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.community_posts(id) on delete cascade,
  author_id  uuid not null references public.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  type       text not null check (type in ('quest','achievement','level','community','summary','friend')),
  title      text not null,
  body       text not null,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

create table if not exists public.subscriptions (
  user_id               uuid primary key references public.users(id) on delete cascade,
  plan                  text not null default 'free' check (plan in ('free','plus')),
  status                text not null default 'inactive' check (status in ('inactive','active','trialing','past_due')),
  provider              text not null default 'none' check (provider in ('none','stripe')),
  stripe_customer_id    text,
  stripe_subscription_id text,
  renews_at             timestamptz,
  updated_at            timestamptz not null default now()
);

create table if not exists public.reports (
  id         uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  post_id    uuid references public.community_posts(id) on delete cascade,
  reason     text not null check (char_length(reason) between 1 and 300),
  status     text not null default 'open' check (status in ('open','reviewing','resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.blocked_users (
  user_id    uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);

-- ---------------------------------------------------------------------------
-- Server-side reward engine (transaction-safe, idempotent, capped)
-- ---------------------------------------------------------------------------
create or replace function public.award_xp(
  p_user uuid, p_amount int, p_reason text, p_reference text, p_idempotency text
) returns int language plpgsql security definer set search_path = public as $$
declare
  v_today date := current_date;
  v_earned int;
  v_award int;
  v_total int;
  v_level int;
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text || v_today::text));

  if exists (select 1 from public.xp_transactions where idempotency_key = p_idempotency) then
    return 0;
  end if;

  v_earned := coalesce((select sum(amount) from public.xp_transactions where user_id = p_user and date_key = v_today), 0);
  v_award := greatest(0, least(coalesce(p_amount, 0), 60, 250 - v_earned));

  if v_award = 0 then return 0; end if;

  insert into public.xp_transactions (user_id, amount, reason, reference_id, idempotency_key, date_key)
  values (p_user, v_award, p_reason, p_reference, p_idempotency, v_today);

  update public.users set total_xp = total_xp + v_award where id = p_user returning total_xp into v_total;
  select level into v_level from public.levels where xp_required <= v_total order by xp_required desc limit 1;
  update public.users set level = coalesce(v_level, 1) where id = p_user;
  return v_award;
end $$;

create or replace function public.metric_value(p_user uuid, p_metric text)
returns numeric language sql stable set search_path = public as $$
  select case p_metric
    when 'questsCompleted' then (select count(*) from public.user_quests where user_id = p_user and state = 'completed')
    when 'learningSessions' then (select count(*) from public.activity_sessions where user_id = p_user and type_id in ('learning','strength-learning','cardio-learning'))
    when 'categoriesExplored' then (select count(distinct type_id) from public.activity_sessions where user_id = p_user)
    when 'communityContributions' then (select count(*) from public.community_posts where author_id = p_user) + (select count(*) from public.comments where author_id = p_user)
    when 'restDays' then (select count(*) from public.rest_days where user_id = p_user)
    when 'sessionsRecorded' then (select count(*) from public.activity_sessions where user_id = p_user)
    when 'level' then (select level from public.users where id = p_user)
    when 'challengesJoined' then (select count(*) from public.challenge_participants where user_id = p_user)
    else 0 end;
$$;

create or replace function public.complete_quest(
  p_user uuid, p_quest uuid, p_idempotency text
) returns int language plpgsql security definer set search_path = public as $$
declare
  v_state text;
  v_reward int;
  v_title text;
  v_ach record;
begin
  perform pg_advisory_xact_lock(hashtext(p_user::text || p_quest::text));

  select uq.state, q.title, q.xp_reward into v_state, v_title, v_reward
  from public.user_quests uq join public.quests q on q.id = uq.quest_id
  where uq.user_id = p_user and uq.quest_id = p_quest and uq.day = current_date;

  if v_state is null or v_state = 'completed' then
    raise exception 'Quest is not available for completion';
  end if;

  v_reward := public.award_xp(p_user, v_reward, 'Quest: ' || v_title, p_quest::text, p_idempotency);
  update public.user_quests
    set state = 'completed', completed_at = now()
    where user_id = p_user and quest_id = p_quest and day = current_date;

  for v_ach in
    select a.* from public.achievements a
    where not exists (
      select 1 from public.user_achievements ua
      where ua.user_id = p_user and ua.achievement_id = a.id
    )
    and public.metric_value(p_user, a.criteria->>'metric') >= (a.criteria->>'target')::numeric
  loop
    insert into public.user_achievements (user_id, achievement_id) values (p_user, v_ach.id) on conflict do nothing;
    perform public.award_xp(p_user, v_ach.reward_xp, 'Achievement: ' || v_ach.name, v_ach.id, p_idempotency || '-' || v_ach.id);
    insert into public.notifications (user_id, type, title, body)
    values (p_user, 'achievement', 'Achievement unlocked: ' || v_ach.name, v_ach.description);
  end loop;

  insert into public.notifications (user_id, type, title, body)
  values (p_user, 'quest', 'Quest complete: ' || v_title, 'Progress recorded. Rest is part of the plan.');
  return v_reward;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.user_preferences enable row level security;
alter table public.quests enable row level security;
alter table public.user_quests enable row level security;
alter table public.activities enable row level security;
alter table public.activity_sessions enable row level security;
alter table public.xp_transactions enable row level security;
alter table public.rest_days enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.cosmetics enable row level security;
alter table public.user_cosmetics enable row level security;
alter table public.friends enable row level security;
alter table public.community_challenges enable row level security;
alter table public.challenge_participants enable row level security;
alter table public.community_posts enable row level security;
alter table public.post_reactions enable row level security;
alter table public.comments enable row level security;
alter table public.notifications enable row level security;
alter table public.subscriptions enable row level security;
alter table public.reports enable row level security;
alter table public.blocked_users enable row level security;

drop policy if exists "users read" on public.users;
create policy "users read" on public.users for select to authenticated
using (id = auth.uid() or exists (
  select 1 from public.user_preferences p
  where p.user_id = users.id and p.privacy->>'publicProfile' = 'true'
));
drop policy if exists "users update own" on public.users;
create policy "users update own" on public.users for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "preferences own" on public.user_preferences;
create policy "preferences own" on public.user_preferences for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "quests readable" on public.quests;
create policy "quests readable" on public.quests for select to authenticated using (active = true);

drop policy if exists "user quests own" on public.user_quests;
create policy "user quests own" on public.user_quests for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "activities readable" on public.activities;
create policy "activities readable" on public.activities for select to authenticated using (true);

drop policy if exists "sessions own" on public.activity_sessions;
create policy "sessions own" on public.activity_sessions for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "xp own" on public.xp_transactions;
create policy "xp own" on public.xp_transactions for select to authenticated using (user_id = auth.uid());

drop policy if exists "rest own" on public.rest_days;
create policy "rest own" on public.rest_days for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "achievements readable" on public.achievements;
create policy "achievements readable" on public.achievements for select to authenticated using (true);
drop policy if exists "user achievements own" on public.user_achievements;
create policy "user achievements own" on public.user_achievements for select to authenticated using (user_id = auth.uid());

drop policy if exists "cosmetics readable" on public.cosmetics;
create policy "cosmetics readable" on public.cosmetics for select to authenticated using (true);
drop policy if exists "user cosmetics own" on public.user_cosmetics;
create policy "user cosmetics own" on public.user_cosmetics for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "friends own" on public.friends;
create policy "friends own" on public.friends for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "challenges readable" on public.community_challenges;
create policy "challenges readable" on public.community_challenges for select to authenticated using (true);
drop policy if exists "participants own" on public.challenge_participants;
create policy "participants own" on public.challenge_participants for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "posts readable" on public.community_posts;
create policy "posts readable" on public.community_posts for select to authenticated using (hidden = false);
drop policy if exists "posts insert own" on public.community_posts;
create policy "posts insert own" on public.community_posts for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "posts update own" on public.community_posts;
create policy "posts update own" on public.community_posts for update to authenticated using (author_id = auth.uid());

drop policy if exists "reactions readable" on public.post_reactions;
create policy "reactions readable" on public.post_reactions for select to authenticated using (true);
drop policy if exists "reactions own" on public.post_reactions;
create policy "reactions own" on public.post_reactions for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "comments readable" on public.comments;
create policy "comments readable" on public.comments for select to authenticated using (true);
drop policy if exists "comments own" on public.comments;
create policy "comments own" on public.comments for all to authenticated
using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists "notifications own" on public.notifications;
create policy "notifications own" on public.notifications for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "subscriptions own" on public.subscriptions;
create policy "subscriptions own" on public.subscriptions for select to authenticated using (user_id = auth.uid());

drop policy if exists "reports own" on public.reports;
create policy "reports own" on public.reports for insert to authenticated with check (reporter_id = auth.uid());

drop policy if exists "blocked own" on public.blocked_users;
create policy "blocked own" on public.blocked_users for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Role privileges (RLS still restricts what each role can see and change).
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;

-- Reward functions must be callable only by the server (service role bypasses RLS).
revoke all on function public.award_xp(uuid,int,text,text,text) from anon, authenticated;
revoke all on function public.complete_quest(uuid,uuid,text) from anon, authenticated;
