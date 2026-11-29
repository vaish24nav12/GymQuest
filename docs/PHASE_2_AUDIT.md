# GymQuest — Phase 2 audit

Date: 2026-11-29 · Scope: Phase 2A (foundations) + Phase 2B (exercise learning)

## 1. What was inspected

- `AGENTS.md`, `README.md`, `DESIGN.md`, `docs/IMPLEMENTATION.md`, `docs/WORKOUTS.md`, `docs/COMPLETION_REPORT.md`, `docs/REAL_SERVICES.md`, `docs/STRIPE.md`
- `package.json`, `tsconfig.json`, `next.config.ts`, `.env.example`, `.env.local` (presence only, never read)
- `supabase/schema.sql`
- `src/lib/store.ts`, `src/lib/types.ts`, `src/lib/workouts.ts`, `src/lib/exercise-data.ts`, `src/lib/exercise-browser.ts`, `src/lib/reference.ts`, `src/lib/sessions.ts`, `src/lib/hooks.ts`, `src/lib/utils.ts`, `src/lib/theme.ts`, `src/lib/nav.ts`
- `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/proxy.ts`
- All `src/app/api/*` route handlers
- `src/components/ExercisePicker.tsx`, `src/components/ExercisePreviewModal.tsx`, `src/app/exercises/page.tsx`
- Exercise datasets: `src/lib/exercise-data.json` (2,200), `data/free-exercise-db.exercises.json`, `data/exercises-dataset.exercises.json`

## 2. Authentication implementation (existing)

- Browser Supabase client: `createBrowserClient` from `@supabase/ssr`, gated by `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` (`supabaseConfigured`).
- Server client + admin client (service role) in `src/lib/supabase/server.ts`.
- Session refresh via Next 16 `proxy.ts` (matcher excludes static assets).
- **No dedicated auth UI** (sign in / sign up / password reset). The app runs in clearly-labelled Demo Mode with `isAuthenticated: true, isDemo: true, user.id: "demo-user"`.
- `/api/checkout`, `/api/portal`, `/api/subscription`, `/api/xp/award` read `auth.getUser()` server-side and fall back to `DEMO_CHECKOUT_USER_ID` (demo convenience).
- `schema.sql` has `handle_new_user()` trigger creating `users` + `user_preferences` rows on `auth.users` insert.
- **Gap:** no client-side sign-in/sign-up flow, no password recovery, no protected-route redirect, no session restoration beyond proxy refresh.

## 3. Supabase tables and relationships

Existing schema (see `supabase/schema.sql`) covers: levels, quest_categories, activity_types, users, user_preferences, quests, user_quests, activities, activity_sessions, xp_transactions, rest_days, achievements, user_achievements, cosmetics, user_cosmetics, friends, community_challenges, challenge_participants, community_posts, post_reactions, comments, notifications, subscriptions, reports, blocked_users. RLS enabled on all; policies scope by `auth.uid()`. Reward RPCs `award_xp`, `complete_quest` revoked from anon/authenticated.

**Missing for Phase 2B:** saved exercises, user exercise history, personal routines, sync metadata. `personal_routines`/`saved_exercises`/`exercise_history`/`sync_state` tables do not exist yet.

## 4. Database operations

- Server-side reward pipeline (`/api/xp/award`) calls `award_xp` RPC with idempotency key, amount cap 60, daily cap 250.
- `/api/checkout` creates Stripe Checkout session with `client_reference_id = userId`.
- Webhook upserts `subscriptions` on `user_id` conflict.
- No workout-session persistence endpoints exist; sessions live only in Zustand/localStorage.

## 5. Zustand persistence

- Store key `gymquest-demo-v1`, `skipHydration`, persist `version: 2` with `migrate`.
- Demo data seeded from `demoHistory()`; `isDemo: true`.
- Theme default `system`, legacy paper themes migrate to `system`.
- `savedExerciseIds` is part of persisted state (local only).
- **Gap:** no cloud sync; no conflict handling; no retry; no offline queue.

## 6. Demo-mode behaviour

- `isDemo` flag; demo identity `demo-user` / `Trainee` / `demo@gymquest.local`.
- Demo data clearly labelled; `/api/health` reports `mode: demo` when unconfigured.
- Demo checkout via `DEMO_CHECKOUT_USER_ID` env.
- **Gap:** no explicit configuration strategy document; demo and production data share the same store shape.

## 7. Exercise data structure

`ExerciseGuide` (src/lib/workouts.ts):
- id, name, category, muscles (MuscleGroup[]), level, equipment, instructions[], safety, tip, image?, source?, attribution?, instructionsByLanguage?
- External dataset (src/lib/exercise-data.json, 2,200 records) has: id, name, category, muscles, level, equipment, instructions[], safety, tip, image, source, attribution. No primary/secondary muscle split, no common mistakes, no variations, no media beyond static image, no gif/video.
- Built-in guides (8) have same shape.
- `EXTERNAL_EXERCISE_GUIDES` = exerciseData cast as ExerciseGuide[].

## 8. Exercise media and attribution

- External images at `/exercise-images/free-exercise-db/...` and `/exercise-images/exercises-dataset/...` (static JPG).
- Attribution present (`free-exercise-db; Unlicense (public domain)`).
- `ExercisePreviewModal` supports video/gif/frames/poster but external data only provides `image`.
- **Gap:** no media-resolution system; no lazy loading; no broken-link handling beyond `<img>`.

## 9. Exercise filtering

- `filterExercises` in `exercise-browser.ts`: level, muscle, equipment, category, source, savedOnly, search tokens, sort (name/level/logged). Pagination in `/exercises` (PAGE_SIZE 24).
- `ExercisePicker`: searchable, recent + saved + starters, max ~12 results.
- Performance: never renders all 2,200 as buttons (fixed). `/exercises` renders 24 at a time.

## 10. Exercise preview implementation

- `ExercisePreviewModal` with LoopingPreview (video/gif/frames/poster fallback to placeholder).
- No dedicated exercise detail route (`/exercises/[id]` does not exist).

## 11. API security

- `/api/checkout`: zod input validation; server-side auth via `getUser()`; falls back to demo id. Stripe secret server-only. OK but demo fallback can be misused.
- `/api/portal`: same.
- `/api/webhooks/stripe`: signature verification; admin client. OK.
- `/api/recommendations`: zod validation; OpenAI key server-only; results constrained to known ids. OK.
- `/api/exercises/external`: no auth (public data, acceptable); limit capped at 12; revalidate 86400. OK but no rate limiting.
- `/api/subscription`: server-side auth. OK.
- `/api/xp/award`: server-side auth + RPC. OK.
- `/api/health`: exposes configuration booleans only. OK.
- **Gaps:** no rate limiting anywhere; no CSRF protection; `/api/exercises/external` upstream fetch could be abused (SSRF-ish but URL is fixed); no ownership verification beyond user id.

## 12. Missing functionality

- No auth UI (sign in/up/reset).
- No protected-route redirect.
- No cloud persistence for workouts/sessions/saved exercises.
- No exercise detail route.
- No media-resolution system.
- No exercise data validation tests.
- No saved-exercise cloud persistence.
- No personal routines table.
- No sync metadata / offline queue.
- No rate limiting.

## 13. Potential data migration problems

- Store persist v2; adding cloud sync requires mapping local ids to server ids.
- `user_preferences.theme` schema still uses legacy `midnight`/`aurora`/`ember` (DB) vs app `light`/`dark`/`system` — mismatch.
- Exercise ids: external use `fed-*`/`wger-*` prefixes; built-in use slugs. Must preserve all.
- `muscles` is MuscleGroup[] (coarse 7 groups) not individual muscles — anatomical precision limited.

## 14. What is good and should be preserved

- Pure game engine (`lib/game.ts`) with tests.
- RLS + reward RPCs.
- Exercise browser filter/pagination architecture.
- ExercisePicker fast selection.
- Theme system (light/dark/system, pre-paint).
- 5-area nav.
- Design system tokens.

## 15. Recommended implementation order (Phase 2)

1. Database migrations: saved_exercises, exercise_history, personal_routines, sync_state; fix theme constraint; add indexes.
2. Auth UI + protected routes + password recovery.
3. Persistence: server endpoints for workout sessions + saved exercises; local-first sync with retry.
4. API security: rate limiting, ownership checks, input validation audit.
5. Exercise data validation tests.
6. Exercise detail route + media resolution.
7. Library/picker improvements (recently viewed, saved).
8. Testing (auth, persistence, exercise library, security).
PY