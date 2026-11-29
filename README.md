# GymQuest 🎮

A mobile-first **workout app**: log sets, reps, weight and rest; follow structured strength, muscle or conditioning plans; use rest/interval/circuit timers; and track progressive overload from your own history. GymQuest keeps XP, levels, achievements and flexible streaks as an **optional** progression layer — never body-image pressure or competitive exercise volume.

> **This build runs in clearly-labelled Demo Mode.** All demo data lives in your browser (`localStorage`). No health data is transmitted and no payment is taken. Configure Supabase/Stripe to activate real services.

---

## Quick start

```bash
cd /gymquest
pnpm install
pnpm dev            # http://localhost:3000
```

Production check:

```bash
pnpm typecheck
pnpm test           # 15 game-engine unit tests
pnpm build
pnpm start
```

---

## What is implemented

| Area | Status | Notes |
| --- | --- | --- |
| Dashboard | ✅ | Workout-first hierarchy: welcome → **Log the work** session card → readiness → optional challenges → recommendations → community. Desktop keeps full analytics. |
| Quest Map | ✅ | Optional challenge map: 6 themed paths, 24 nodes, prerequisites, unlocks, path progress, node details, mobile path tabs |
| Quest system | ✅ | 7 categories, details, start/complete, availability states, history, search/filters |
| XP & levels | ✅ | Configurable curve, titles, daily cap (250), per-reward cap (60), level-up overlay + procedural chime |
| Achievements | ✅ | 10 achievements, criteria evaluation, rarity, unlock timeline and gallery |
| Avatar & cosmetics | ✅ | SVG avatar, 6 customisation slots (style, outfit, accessory, aura, expression, backdrop), contextual motion, unlockable collections |
| Onboarding | ✅ | 6-step workout setup: goal, equipment, interests, lifting experience, session length, training days, units and accessibility |
| Workout settings | ✅ | Units (kg/lb), default rest, weight increment, auto-start rest timer, training days and goal — applied to the workout log |
| Progression feedback | ✅ | Animated XP counters, +XP toasts, level-up celebration with unlock previews and milestone titles |
| Streaks | ✅ | Flexible 2-day grace, rest days, no penalties or guilt language |
| Exercise library | ✅ | 8 guided exercises (beginner → advanced), target muscles, instructions, safety notes, save-for-later |
| Workout logging | ✅ | Exercise picker, reps/weight/rest quick entry, per-set history, last-set lookup and +2.5 kg progression suggestion |
| Plans & timers | ✅ | 3 pre-built programs, custom routine builder, rest/interval/circuit timers with rounds |
| Activity tracking | ✅ | Timer (start/pause/resume/finish), manual entry, history, 9 activity types |
| Training analytics | ✅ | Personal records, estimated 1RM, weekly sets per muscle, per-lift history, training streak and total tonnage |
| Weekly training planner | ✅ | Plan-led 7-day week with exercise/sets/reps/rest and scheduled recovery, driven by active or pre-built plans |
| Progress | ✅ | Workout data first; optional XP/badge panel kept in a collapsed section, rest-day declaration and activity history |
| Community | ✅ | Feed, reactions, comments, challenges, friends, report, block, private-by-default settings |
| Recommendations | ✅ | Configurable scoring by time, preferences, accessibility needs, recovery and variety |
| Notifications | ✅ | In-app panel, read state, per-category preferences, quiet hours |
| Subscription | ✅ | Free/Plus comparison, upgrade/downgrade UI, Stripe checkout + webhook placeholders |
| Settings | ✅ | Account, privacy, notifications, accessibility, themes, data export, account deletion |
| Backend | ✅ | Supabase clients, middleware session refresh, validated API routes, RLS schema, DB reward RPCs |
| Accessibility | ✅ | Focus rings, ARIA roles, keyboard-dismissible dialogs, reduced-motion support (system + in-app) |

---

## Architecture

```
src/
  app/                  # Next.js App Router pages + API route handlers
    (root)/             # Home, Quests, Progress, Community, Profile
    exercises|achievements|plus|settings
    api/health|xp/award|checkout|webhooks/stripe
  components/           # Design-system primitives, game components, charts, app shell
  lib/
    game.ts             # Pure progression/reward/streak/recommendation engine
    store.ts            # Zustand + persisted demo state and all user actions
    demo-data.ts        # Clearly-labelled demo catalogue and seeded history
    supabase/           # Browser/server/admin clients
    sound.ts            # Procedural Web Audio chimes
  proxy.ts              # Supabase session refresh (Next 16 proxy convention)
supabase/schema.sql     # Normalized schema, RLS, idempotent reward RPCs
```

### Design system
Dark charcoal surfaces, restrained violet/electric-blue/cyan accents, Space Grotesk display + Inter body, subtle gradients and glow, glass panels, skeleton loaders, empty/error/confirmation states, responsive sidebar → bottom navigation, reduced-motion support at both OS and app level.

### Reward integrity
- Server-side (production): `award_xp` and `complete_quest` Postgres functions with advisory locks, idempotency keys, a 60 XP per-reward cap and a 250 XP daily cap. RLs restrict all client tables; reward RPCs are revoked from `anon`/`authenticated`.
- Demo mode: the same rules are implemented in the pure `lib/game.ts` engine and applied by the Zustand store.
- Rest days and missed days never reduce XP or break progress permanently.

---

## Design system — Industrial Athlete

The UI was rebuilt from a design-skill audit rather than patched. Direction: **concrete-black instrument panel**, chalk-white condensed display type (Barlow Condensed), IBM Plex Mono utility labels, acid-lime signal, ember for effort/warning, steel for inactive structure. Sharp 2px geometry, corner-frame markers, visible navigation rails, one focal action per screen.

Skills installed under `/root/.agents/skills` and applied: `audit-ai-design-slop`, `no-ai-design-slop`, `design-first-ui-prompting` (anti-AI-slop gates); `solar-duotone-bold`, `build-awwwards-quality-sites` (icon/craft discipline); `power`, `brutalism`, `bold`, `premium`, `impeccable`, `dramatic`, `refined` (bold industrial foundations); `tech-green-dark-mode-modern`, `framed-tech-dark-border-gradient`, `dark-glass-clean-layout` (framed dark surfaces, mono metadata, restrained glow); `animation-systems`, `container-lines`, `corner-diagonals`, `corner-lasers`, `number-details`, `atmosphere-background` (functional motion and technical framing).

Removals from the previous UI: all purple/gradient identity, gradient text, layered blur blooms, floating card hover motion, pill-heavy chrome and repeated glow decoration. Tone is contextual: disciplined in core flows, emphatic on level-up, supportive around rest.

## Competitive UI research with REA

Installed **REA (Reverse Engineer Anything)** v6.10.1 from `morluto/rea`:
- CLI at `/usr/local/bin/rea` (runs under a local Node 24 runtime at `/opt/node24`, because REA requires Node ≥22.23.4).
- Bundled `reverse-engineer-anything` + `rea-analysis-optimization` skills in `/root/.agents/skills`.
- MCP server `rea` registered in `/root/.config/opencode/opencode.jsonc` (available after client restart).

Using REA's passive CDP observation (`list_browser_targets`, `inspect_web_page`, `capture_web_screenshot`) on live fitness products (Strava, Peloton, Freeletics, Nike Training Club, AllTrails, MyFitnessPal) produced these findings, applied to GymQuest:

| Source | Observed pattern | GymQuest implementation |
| --- | --- | --- |
| Freeletics | Adaptive coach; user chooses workout days and duration; adjust anytime | New `/coach` weekly planner with adjustable days/minutes/focus and scheduled recovery days |
| AllTrails | Explore / Saved / Record model | Bookmark buttons on quests and exercises, persisted; `Saved` filter in Quests |
| Strava | Community-powered motivation, challenges | (already present) Challenges, reactions, achievement sharing |
| MyFitnessPal / Nike | Oversized numeric + condensed display hierarchy | Progress page hero streak metric and stronger condensed type |
| Peloton / Nike | Single strong hero moment, restrained palette | Retained Industrial Athlete thesis; no new decoration added |

Research artifacts: `/tmp/rea-shots/*.png`, repo at `/tmp/rea`. No app code from those products was copied; only behavioral/IA patterns were adapted.

## Second evolution phase — all-user experience

Following your direction (serve **all** user types, Home should feel **ready and powerful**, prioritise all six upgrade areas), and a second REA pass over Centr, Future, Strava Challenges and Apple Fitness+:

| Upgrade | What shipped |
| --- | --- |
| Recovery & readiness | `computeReadiness()` derives a gentle 0–100 signal from participation and rest; `ReadinessCard` on Home and Coach. Rest always raises readiness; nothing is penalised. |
| Adaptive Coach 2.0 | Readiness-aware regeneration (reduces active days when recovery is suggested), avoids recently completed quests, plan history with restore, and a local-planning disclaimer. |
| AI quest recommendations | `POST /api/recommendations` validates input, runs deterministic rules first, and optionally re-ranks via a server-side OpenAI call when `OPENAI_API_KEY` is set. The key never reaches the browser; results are constrained to known quest IDs. Home and Quests display the active source. |
| Installable PWA | Web manifest, 192/512 PNG + SVG icons, offline service worker with an offline page, and an install prompt component. |
| Progress intelligence | Narrative insights panel: momentum, strongest category, consistency and a suggested next focus. |
| Social depth | Teams tab with participation-only team goals, Kudos action on feed posts, persistence for joined teams. |
| Real services | `docs/REAL_SERVICES.md` documents Supabase/Stripe/OpenAI env setup; Settings shows live connection status. |

REA findings applied here: Centr's **Read → Apply → Progress** loop, Future's **360° roadmap / adjustment** language, Strava's **themed challenges with category filters**, Apple Fitness+'s **metrics that keep you on track**.

## Skills, APIs and resources

167 agent skills are installed under `/root/.agents/skills` (app/runtime, design, engineering, research and Stripe). Public APIs wired into the app: Supabase, Stripe, OpenAI (server-only), **wger** exercise database and **Wikipedia REST** for educational summaries — the latter two power the new `/resources` page with no API keys. See `docs/RESOURCES.md` for the full inventory and references.

## Design system

See `DESIGN.md` for the token system, anti-slop rules and motion system distilled from the installed design/animation skills.

## Craft Anything (design inspection)

Installed **Craft Anything v0.6.1** from `storytold/craft-anything` (prebuilt ARM64 release at `/opt/craft-anything`, CLI at `/usr/local/bin/craft-anything-cli`), registered its MCP server in OpenCode, and installed its `craft-anything` skill. It inspected the live GymQuest page with `web_site_open` and recorded a design-evidence id; its Chromium engine is configured to use a no-sandbox wrapper.

Applied to this pass: route-level fade/rise transitions, staggered hero reveals, subtle card lift, button press feedback, and reduced-motion-safe defaults. Screenshot comparisons are done with Craft's `web_pixels_compare`. See `docs/IMPLEMENTATION.md`.

## Configuring real services

1. Copy `.env.example` → `.env.local`.
2. **Supabase**: create a project, run `supabase/schema.sql` in the SQL editor, fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and (server-only) `SUPABASE_SERVICE_ROLE_KEY`. The app then uses real auth + database instead of demo persistence.
3. **Stripe**: create a subscription price, set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PLUS` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, and register `/api/webhooks/stripe`.
4. Restart the server. `/api/health` reports the active mode.

**Never** put service-role or Stripe secret keys in `NEXT_PUBLIC_*` variables.

---

## Known limitations

- Demo Mode is local-only: clearing browser storage resets progress, and there is no cross-device sync until Supabase is configured.
- Authentication UI uses a clearly-labelled demo sign-in. With Supabase configured, session refresh is wired via `proxy.ts`; a full hosted login screen can be layered on top.
- Payments are functional placeholders: no card is charged in Demo Mode. Real subscriptions require Stripe credentials and a configured price.
- Social feed, comments, reactions and moderation actions are local demo implementations. Production moderation should add human review queues and rate limiting.
- Charts and feeds are seeded with demo history for illustration; the UI labels the app as Demo Mode.
- Health-platform/wearable integrations are intentionally not fabricated; `activity_sessions.source` supports a future `integration` value.
- The app is a responsive web application, not a native App Store binary. Expo tooling installed earlier in the environment can wrap it later if desired.

---

## Testing notes

- `pnpm test` covers XP curve, daily/per-reward caps, streak grace, achievement evaluation and recommendation filters.
- Browser smoke test exercised every route, quest completion, detail dialog, activity timer, reduced-motion toggle, Plus upgrade, community reaction and mobile bottom navigation with **zero console/page errors**.
- Production build compiles and prerenders all 9 pages plus 4 API routes.
