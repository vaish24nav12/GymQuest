# GymQuest — Phase 2K security review

Date: 2026-12-05
Baseline commit: `8b305ef`
Status: prepared review. No migration applied. No RLS disabled. No permissive policies added.

## 1. Threat model for Phase 2K schema changes

Adding tables/columns must not let an unauthenticated user read/write others' data, must not weaken existing RLS, must not expose service-role, and must not turn a constraint into silent data corruption. The four new tables hold personal training data; `activity_sessions` is already personal. `user_preferences` is personal. Theme widening must not allow injecting invalid values.

## 2. Ownership model

- `public.users.id` is the canonical owner; `public.users.id → auth.users(id) on delete cascade`.
- Every personal table has `user_id uuid not null references public.users(id) on delete cascade`. `sync_state.user_id` is PK + same FK. `saved_exercises.user_id` is PK-part + same FK. `personal_routines.user_id`, `exercise_history.user_id` same. `activity_sessions.user_id` already same.
- `user_preferences.user_id` PK + same FK.
- No `user_id` nullable on owned rows. No `user_id` default `auth.uid()` requirement, but policy `with check (user_id = auth.uid())` enforces insert ownership. App inserts `user_id=user.id` from `supabase.auth.getUser()`.
- **Caveat:** app API routes use `createAdminClient()` (service-role) which **bypasses RLS**, then manually `.eq("user_id", user.id)`. RLS on these tables is defense-in-depth, not the only boundary. App must keep filtering. Phase 2J verified cross-user denial through PostgREST with user JWTs; it did **not** prove a bug-free service-role route. Review route ownership. (Not a Phase 2K schema change; noted.)

## 3. RLS requirements

- `alter table ... enable row level security` for every new table. **Never `disable row level security`.** (Base schema already enabled on existing.)
- `force row level security` not needed; owner policy `to authenticated`. Service-role still bypasses but is server-only. `anon` gets nothing (no `to anon`, no `public`).
- Policies: `for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())`. Single `for all` covers SELECT/INSERT/UPDATE/DELETE; no separate permissive `using (true)`. `with check` prevents spoofing `user_id`.
- `drop policy if exists "<name>" then create policy "<name>"` to avoid duplicate-policy error and re-application; this removes then re-adds same policy, not weakening. No `drop policy` on existing non-Phase-2 tables.
- Existing `user_preferences` `preferences own` `for all` already correct; **do not recreate** it. Theme constraint is separate from RLS.
- `activity_sessions` own RLS already enabled; adding columns doesn't change row visibility. No policy change for Phase 2I.
- `sync_state` no app usage yet but still RLS + owner.
- Recommended grants: `grant select, insert, update, delete to authenticated`; **not** `to anon`; **not** `grant all`. No `security definer` on new objects.

## 4. Constraint safety

### Theme `user_preferences_theme_check`

Current: `check (theme in ('midnight','aurora','ember'))`. App `ThemeMode` `light|dark|system` + `prefsSchema` `enum(['light','dark','system'])`. App `normalizeTheme` unknown→`system`. Current app writes `light/dark/system` → `23514`.

Prepared: `drop constraint if exists` then `add constraint check (theme in ('light','dark','system','midnight','aurora','ember'))`.

- **Not data-destructive.** Adding CHECK validates existing rows. Existing live `midnight` valid. But if any row has `theme` outside the widened set, `ADD CONSTRAINT` **fails** (not silently rewrites). Pre-check in plan. **Do not `UPDATE` user data** to satisfy constraint without authorization.
- Keeps legacy values. App normalizes. **Do not** `drop constraint` and leave unconstrained. **Do not** use permissive `theme text` no check.
- Optional `alter ... set default 'system'` separate; not in core; doesn't modify existing.
- `theme` column `not null` already.

### `activity_sessions` additions

`add column if not exists ... not null default`. `sets jsonb not null default '[]'`. `updated_at not null default now()`. Adding `not null` with default backfills existing rows with default; **not data loss** but changes stored value. On live these columns absent; existing `activity_sessions` rows would get `sets='[]'`, `updated_at=now()`, `client_id=null`. `client_id` nullable. No `drop`. No `unique` on existing column. Partial unique on `(user_id, client_id) where client_id is not null`.

### `exercise_history` / `personal_routines` created tables

Checks mirror app: `sets>=0`, `reps>=0`, `weight>=0`, `unit in kg/lb`, `name 1..80`, `pending_count>=0`. No `update` backfill in safe SQL. `session_id` text not FK. `client_id` partial unique. `deleted_at` soft-delete; no hard delete by migration. `exercises` jsonb. `note`.

## 5. Foreign keys

`references public.users(id) on delete cascade`. Deleting an auth user cascades `public.users` + owned rows. Not a Phase 2K change to cascade on `activity_sessions`. No FK from `exercise_id`. No FK `session_id`. `activity_sessions.type_id` existing `activity_types`.

## 6. Unauthenticated access denial

- RLS + no `anon` policy + no `grant to anon` → anonymous `GET/POST/PATCH/DELETE` sees 0 / `42501`.
- App proxy `src/proxy.ts` redirects non-public; routes check `getUser()` → 401. (Phase 2J notes proxy 307 for `/api/*`; not a Phase 2K schema issue. Not "fixed" by permissive RLS.)
- **Never** add `using (true)`/`with check (true)` or grant `to anon`.

## 7. Service-role security

- `SUPABASE_SERVICE_ROLE_KEY`/`SUPABASE_SECRET_KEY` server-only; `server-only`. Never `NEXT_PUBLIC_*`. Never commit `.env.local`. Never print.
- `apply-schema.mjs` uses PAT (`SUPABASE_ACCESS_TOKEN`), not service-role, for DDL. PAT exported locally, not in chat.
- This Phase 2K audit did not print secrets. Live inspection used service-role from `.env.local` in-process; no output.

## 8. Migration-tracking security

No ledger currently. `apply-schema.mjs` re-applies; safe due to idempotency, but `PY` + backfill + no ledger are risks. Recommend (not applied) a migration ledger + `validate schema` CI. Not required for prepared safe SQL.

## 9. Conclusion

Prepared SQL preserves data, preserves ownership, preserves/enforces RLS, adds no permissive policy, adds no anon access, keeps constraints, keeps grants to `authenticated`. **No live change applied.** Remaining security notes (service-role + manual `user_id` filtering; `robots.txt`/CSP from Phase 2J; `users read` public-profile branch; no generated DB types) are application hardening, not schema permissiveness.
