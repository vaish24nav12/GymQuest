# GymQuest development record

## Phase 1 — Repository audit

- Working directory `/` contained **no application code**: no `package.json`, framework, design system, backend or deployment config.
- Existing directories (`/root/faceless-resources`, `/root/heaven-clips-ops`, `/root/n8n-*`, `/root/yt`, `/root/.agents/skills`) are unrelated video/automation tooling and were **left untouched**.
- Available toolchain: Node 22.22.1, pnpm, TypeScript 5.9.3, Expo/EAS CLIs, Playwright.
- Decision: create a new project at `/gymquest`. Stack: Next.js 16 (App Router), React, TypeScript strict, Tailwind CSS 4, Framer Motion, Lucide, Recharts, Zustand, Zod, Supabase (SS SDK), Stripe. Rationale: the brief specifies Next.js, server-side Supabase/RLS, Stripe and Vercel-style deployment, plus a desktop sidebar — a responsive web app is the correct interpretation, and it avoids native build constraints on this Linux host.

## Phase 2 — Plan

- Pure game engine (`lib/game.ts`) isolated from UI so reward rules can be unit-tested and mirrored server-side in SQL.
- Persisted demo store with explicit `isDemo` flag; no fabricated "real" data.
- Design system with tokens, motion rules, skeleton/empty/error states and responsive navigation.
- 9 product surfaces + 4 API handlers + normalized SQL schema with RLS and RPC reward functions.

## Phase 3 — Design system

- `globals.css`: dark palette, restrained neon accents, Space Grotesk/Inter, focus rings, shimmer skeletons, reduced-motion overrides (OS + app), theme variables.
- `components/ui.tsx`: Button, IconButton, Card, SectionTitle, Badge, ProgressBar, Modal, ConfirmDialog, Skeleton, EmptyState, ErrorState, Toggle, Tabs, StatTile.
- `AppShell`: desktop sidebar, mobile bottom bar, demo badge, notification panel, global level-up overlay, hydration gate.

## Phase 4 — Core functionality

- Auth gate with labelled demo sign-in; real Supabase auth wiring via `proxy.ts` and server client.
- Dashboard, quest catalogue with detail modals, daily/weekly/learning/movement/wellness/exploration/community categories.
- XP award pipeline with caps, achievement evaluation, level titles and level-up overlay.
- Activity timer + manual entry, history, weekly charts, consistency heatmap, XP history, category distribution.

## Phase 5 — Advanced functionality

- Avatar customizer with cosmetic unlock conditions and inventory.
- Community feed with reactions, comments, report/block, challenges, friends, privacy controls.
- Configurable recommender (time budget, preferences, accessibility, recovery, variety).
- Notification centre with per-category opt-outs and quiet hours.
- Free/Plus comparison, demo subscription state, Stripe checkout + webhook handlers and SQL subscription table.

## Phase 6 — Testing

- `pnpm typecheck`: clean.
- `pnpm test`: 8/8 unit tests passed (progression curve, reward caps, streaks, achievements, recommendations).
- `pnpm build`: Next.js 16 production build succeeded; 9 static pages + 4 dynamic API routes.
- Playwright smoke test: all routes rendered; quest completion, quest detail modal, activity timer, reduced-motion toggle, demo Plus upgrade, community reaction and mobile bottom navigation all worked. **0 console errors, 0 page errors.**
- Both desktop (1440×960) and mobile (390×844) screenshots reviewed; chart animations disabled so charts render immediately and respect reduced motion.

## Phase 7 — Final audit / fixes applied

- Replaced deprecated Next middleware with the Next 16 `proxy` convention.
- Fixed Tailwind 4 custom-utility naming (hover/focus rules moved to plain CSS selectors).
- Replaced a stale `getState()` read in Home with a reactive selector.
- Wired accessibility preferences into the recommender calls on Home and Quests.
- Corrected cosmetic-kind → avatar-field mapping and notification typing.
- Added header labels for secondary routes.
- Confirmed no secrets are exposed to client-side code; service-role and Stripe secrets are server-only.

## Product polish & gameplay evolution phase

### Audit
Compared the existing screenshots with the implementation: the mobile home was a stacked desktop layout with analytics, timer, calendar and history pushing key gameplay far below the fold; the avatar had four static cosmetic slots; progression feedback was limited to a progress bar and a simple modal; there was no onboarding or visual quest map.

### Changes
- **Mobile Home** rewritten as a dedicated mobile composition with the requested priority order and swipeable daily quests. Analytics/history stay on the desktop dashboard and the Progress page; nothing was removed.
- **Quest Map** (`/quest-map`) added: six paths × four nodes, prerequisites, completion/available/locked states, node detail modal with actions, path progress, legend and mobile path tabs. Added to both navigation systems.
- **Progression feedback**: animated XP counters, transient +XP toast, richer level-up overlay with milestone titles, sparkles and unlock previews.
- **Avatar**: expressions and backdrops added to the data model, SVG renderer and customizer; contextual float/pulse animation respects reduced motion; unlockable collection summary added.
- **Onboarding** (`/onboarding`): six optional steps with skip/back, persistence into recommender/preferences, replay from Settings and a mobile home prompt.
- **Visual audit**: 6-item mobile nav retuned for 390px, chart animations disabled for immediate/reduced-motion rendering, header labels for all secondary routes.

### Verification (this phase)
- `pnpm typecheck`: clean.
- `pnpm test`: 12/12 tests (added 4 Quest Map progression tests).
- Playwright sweep of 11 routes: zero console/page errors; node dialog, avatar expression equip, onboarding completion and mobile nav verified. Desktop and mobile screenshots reviewed.

## Design-skill installation & UI/UX upgrade phase

### Audit
Applied `audit-ai-design-slop` to the rendered screenshots and source: findings were decorative stacking (blur blooms + gradient panels + glow), a generic violet-gradient identity with no product-specific meaning, pill-heavy chrome, repeated icon-heading tiles, motion used as decoration, and low-contrast secondary labels. User confirmed direction: Industrial Athlete, contextual tone, zero purple.

### Installed design skills
Added 21 design skills from `bergside/awesome-design-skills`, `MengTo/Skills` (ui + web-design) and the existing Anthropic/wshobson/React Native design packs already in `/root/.agents/skills`. Full list in `README.md`.

### Changes
- Replaced the entire token layer in `globals.css`: concrete texture, mono labels, condensed display, lime/ember/steel ramps, framed panels, corner ticks, no purple.
- Migrated all 17 source files off violet/blue/cyan utility classes; removed all gradient text, blur blooms and glass layers; squared geometry globally.
- Rebuilt primitives: square primary buttons with mono uppercase labels, framed cards, solid progress fills, framed modal with lime top rule, mono section codes.
- Rebuilt shell: lime/black logo, mono navigation with left status bars, solid header and bottom navigation.
- Industrialized game components: solid hex level badge, chalk-toned avatar rendering, framed XP/level cards, scan-sweep level-up celebration, square +XP toast.
- Unified chart and map palettes; tightened app copy to disciplined/hype/supportive tones.

### Verification
Typecheck, 12 unit tests and production build all pass. Playwright sweep of 8 routes at 1440×960 and 390×844: zero console/page errors; screenshots reviewed for hierarchy, contrast, spacing and absence of purple.

## REA competitive research phase

### Setup
Cloned `morluto/rea` (REA v6.10.1), installed globally with pnpm, added a local Node 24 runtime for its version requirement, created `/usr/local/bin/rea` wrappers, copied its two skills, and registered the `rea` MCP server in OpenCode config. Verified CLI (`rea --version`, `rea list-browser-targets`) and MCP tool availability.

### Research
Launched a CDP Chrome instance, opened Strava, Peloton, Freeletics, Nike Training Club, AllTrails and MyFitnessPal, listed page targets with REA, inspected accessibility/DOM structure with `inspect_web_page`, and captured screenshots with `capture_web_screenshot` (CLI + MCP). Multiple sites presented cookie/region modals; the retained captures and a11y inventories were still sufficient to extract IA and feature patterns.

### Applied upgrades
- `/coach`: adaptive weekly planner (days, minutes, focus) with alternating recovery days, start/save actions and persistence.
- Saved quests and exercises with a `Saved` filter; replaced local-only exercise save state with persisted store state.
- Progress hero with oversized streak/badge/session metrics.
- Coach added to sidebar Discover and mobile home quick actions.

### Verification
Typecheck clean; Playwright confirmed 7-day plan generation, quest start from plan, saved-quest filter, exercise save persistence across reload, progress hero, and zero console errors at desktop/mobile.

## All-user experience phase

### Research (second REA pass)
Re-launched CDP Chrome and inspected WHOOP (Cloudflare-blocked), Apple Fitness+ (`/apple-fitness-plus/`), Fitbod (blocked), Strong (timeout), Centr, Future, Strava Challenges. REA `list_browser_targets` / `inspect_web_page` / `capture_web_screenshot` captured IA and accessibility structure. Patterns: Centr goal-and-progress framing, Future 360° roadmap and 1-minute quiz, Strava themed challenges with category filters, Apple Fitness+ metric-led messaging.

### Implemented
- `computeReadiness()` + `ReadinessCard`; readiness-aware coach regeneration and plan history.
- `POST /api/recommendations` with optional server-side AI reranking; `useSmartRecommendations()` hook used on Home and Quests; honest rule-based/AI labels.
- PWA manifest, generated icons, service worker, offline page, install prompt.
- Progress intelligence panel; Teams tab and Kudos in Community; joined teams persisted.
- Settings service-status badges and `docs/REAL_SERVICES.md` with exact Supabase/Stripe/OpenAI steps.

### Verification
Typecheck clean; 15/15 tests (added readiness and insight tests); production build succeeded with 17 pages + 5 API routes including `/manifest.webmanifest`. Playwright smoke verified all 12 routes, readiness cards, coach 7-day plan + history, saved-quest filter, Teams join, Kudos, recommendations API (rule-based source, 3 quests), health endpoint, PWA manifest (4 icons), mobile navigation and **0 console/page errors**.

## Skills, APIs and resources phase

### Skills
Installed 9 additional high-value skills: Anthropic `webapp-testing`, `web-artifacts-builder`, `mcp-builder`, `skill-creator`; Vercel `web-design-guidelines`; Pikakit `security-scanner`, `code-review`, `seo-optimizer`, `project-planner`. Total: 167 skills.

### Public APIs
Verified key-free access to wger exercise data, Wikipedia REST summaries and Open-Meteo (held in reserve to avoid unnecessary location use). Wired wger and Wikipedia into server-side route handlers with 24h caching, validation and graceful fallbacks. Added `/resources` page with exercise explorer, topic summaries and trusted-reference links; added it to navigation.

### Verification
Typecheck clean; 15/15 tests; production build succeeded with `/resources` and two new API routes. Live API and full-app browser smoke in progress at time of writing.

## Human, data-rich and worth-it phase

### Art and identity
Generated-image credentials were unavailable, so real Unsplash photography was installed locally instead: dark industrial gym hero (`hero-gym.jpg`), two human portrait avatars (`avatar-01/02.jpg`) and a cinematic gym share-card background (`share-bg.jpg`). The SVG cartoon avatar was removed entirely; `Avatar` now renders a real human photo with cosmetic frames, auras and accessory badges. Hero surfaces use the photographic background with a strong dark gradient so the Industrial Athlete system stays intact.

### Real data
- Supabase is seeded with the full catalogue (quests, achievements, cosmetics, activities).
- Exercise Library now loads live exercises from the wger open database via a server route with graceful fallback.
- Resources page provides wger search and Wikipedia learning summaries (24h cached).
- Subscription state is read from Supabase so Stripe webhook changes appear in the UI.

### Making Plus worth it
- Real $7/month Stripe Checkout with Tax and a Customer Portal.
- Plus members get a **Plus Founder** badge, premium avatar frame and a premium share-card frame.
- New "Show off" flow on Profile generates a polished quest card (level, title, streak, badges, founder status) with Web Share API / clipboard fallback.

### REA inspiration
Prior REA passes over Strava (challenges, kudos, community motivation), Apple Fitness+ (metric-led motivation), Peloton (strong single hero moment), Centr (Read → Apply → Progress) and Future (personal roadmap) informed the hierarchy, shareability and progress framing. No protected assets or layouts were copied.

### Verification
Typecheck clean; 15/15 tests; production build in progress at time of writing.

## Native mobile app phase

User clarified the target is a **mobile app, not a web app**. Built a real Expo/React Native client at `/gymquest-mobile` while preserving the web app as the auth/database/billing backend.

- Ported pure engine, types, demo data and quest-map logic from `/gymquest/src/lib`.
- Expo Router with 6 native tabs (Home, Map, Quests, Progress, Community, Profile) and stack screens (Coach, Plus, Onboarding, Exercises, Resources).
- Real photography hero and human avatars; Industrial Athlete theme in React Native StyleSheet.
- Zustand + AsyncStorage persistence; wger public exercise data; Stripe Checkout via WebBrowser.
- Android toolchain installed: JDK 17, Android SDK 36, build-tools 36.0.0, adb, Java-based sdkmanager for ARM64.
- Native Android project generated with `expo prebuild`; typecheck clean; Gradle APK build in progress at time of writing.

## Craft Anything motion/design pass

Installed and configured Craft Anything v0.6.1: prebuilt ARM64 CLI, MCP registration in OpenCode, and its evidence-first skill. Set its Chromium engine to a no-sandbox wrapper and used `web_site_open --allow-run` against the live app at `http://localhost:3006/` (evidence id `ev_0872202928c0557ccd81ce784ac7ca667b05f995a04ea6d614438f44ccf6562c`), confirming the mobile page renders at 390×844 with title, 3 images and 38 links.

Applied refinements:
- Route-level fade/rise transition keyed by pathname in `AppShell` (disabled under reduced motion).
- Staggered `.reveal` entrance on all major page heroes.
- Subtle spring hover/tap on QuestCard, gentle lift on interactive cards, button press feedback.
- All new motion respects both system and in-app reduced-motion settings.

Typecheck clean; 15/15 tests; production build passed. Craft `web_pixels_compare` evidence `ev_ad15377bda16f108a78d97c14b5d9a0a2191b17465bec9fb6eb84826c47f43eb` reported layout similarity **1.0**, perceptual similarity **0.99994**, only **0.57%** pixels changed between pre/post motion screenshots — the motion upgrades are present but restrained.

## Remaining limitations

Documented in `README.md` under "Known limitations": demo-only persistence/auth/payments/social moderation, no fabricated wearable data, and no native store binary in this build.

## Workout-first transformation

Reframed the product from a gamified gym/wellness app to a workout app while keeping the GymQuest name and all working functionality.

- Web: Workouts promoted into primary navigation; Quests/Quest Map moved to Discover; header CTA, login gate, metadata, manifest and home hierarchy rewritten around logging a session. Home now opens with a single standout "Log the work" card showing the last set and active plan.
- Native: five-tab layout (Home, Workouts, Progress, Community, Profile); a shared `WorkoutLogger` powers both the Workouts tab and the `/workout` stack route; Home leads with the session card, with challenges kept in a clearly labelled optional section and reachable from Profile.
- Copy: "adventurer/journey" language replaced with trainee/training/log language; levels, XP and streaks remain intact as optional progression.
- Verified with typecheck, 15/15 unit tests, production build and a mobile browser smoke test on `/workouts`.
