# GymQuest — UI/UX redesign completion report

Date: 2026-11-29 · Branch: working tree (no git repo) · Next.js 16.4.6 (Turbopack)

## 1. Redesigned screens (17 routes)

| Route | Area | What changed |
|---|---|---|
| `/` | Home | One responsive dashboard: masthead + 4-cell stat row, today's plan day with deep link, weekly goal, guided sessions, stretch/warm-ups, body focus; secondary column snapshot, readiness, optional challenge loop, community, recommendations, level progress. |
| `/workouts` | Train | Tabbed log / plans / timers / training data; searchable `ExercisePicker` (recent + saved + starters, max ~12); `?plan=…&day=…&tab=log` deep link activates a plan day and preselects its first exercise. |
| `/exercises` | Train | Searchable, paginated (24) library with filters, facets, saved toggle; never renders all 2,208 entries at once. |
| `/routines/[slug]` | Train | Plan detail / session runner entry. |
| `/sessions` | Explore | Hub: session of the day, weekly set gauge, four-cell discovery strip (library, focus routines, planner, challenges), body focus, full session library. |
| `/session/[id]` | Explore | Framed studio in both themes: real media, hairline separators, tabular numerals, signal progress, fullscreen. |
| `/progress` | Progress | Logged-work stats in a ruled KPI grid; charts (8 col) + calendar/readiness (4 col); searchable `ExercisePicker`; Demo Mode sample-history note. |
| `/community` | Community | Feed, comments, friends, leaderboard; theme-aware. |
| `/coach` | Secondary | Coach screen. |
| `/resources` | Secondary | Resources. |
| `/quests`, `/quest-map` | Secondary | Optional progression; theme-aware. |
| `/achievements` | Secondary | Achievements. |
| `/profile` | Secondary | Profile + avatar customiser. |
| `/plus` | Secondary | Premium info (no new payment flows). |
| `/settings` | Secondary | Light / Dark / System theme selector + preferences. |
| `/onboarding` | Entry | Onboarding. |
| `/report` | Export | Share card keeps its fixed white print palette in both themes (intentional export). |

## 2. Design system (see `DESIGN.md`)

- **Themes:** Light (paper `#F5F3EE`, surface `#FFFFFF`, signal `#0E5C4B`, on-signal white) and Dark (floor `#101211`, surface `#191D1B`, signal `#B8E65A`, on-signal ink `#101211`). Plus System (follows `prefers-color-scheme`, live). Legacy `midnight`/`aurora`/`ember` migrate to `system`.
- **Tokens:** all colour consumed via semantic CSS vars (`--color-bg`, `--color-surface`, `--color-chalk`, `--color-muted`, `--color-signal`, `--color-on-signal`, `--color-line`, `--color-overlay`, `--color-danger`). Charts, SVG rings, modals and the anatomy plate read the same variables.
- **Typography:** Instrument Serif (display) · Inter (body/numerals) · IBM Plex Mono (labels).
- **Navigation:** 5 primary areas (Home, Train, Explore, Progress, Community) — bottom tabs on mobile (64px targets, safe-area), 240px sidebar on desktop with a secondary group. `/exercises`, `/routines/*`, `/report`, `/session/*` fold into their parent area's active state.
- **Theme system:** `src/lib/theme.ts` + `src/lib/theme.test.ts`; pre-paint inline script in root layout sets `data-theme`/`color-scheme` (no flash); `?theme=light|dark` override for QA/screenshots; `meta[name="theme-color"]` syncs.
- **Accessibility:** WCAG AA contrast verified (light ink/paper 16.1:1, signal/paper 7.1:1, white/signal 7.9:1; dark text/page 17.0:1, lime/page 13.0:1, ink/lime 13.0:1); visible focus; 44px+ targets; reduced-motion respected; semantic HTML; skip link.

## 3. Component inventory

Shared (`src/components`): `app-shell` (5-area nav, ThemeToggle/ThemeSync, skip link, notifications, rest timer, level-up/XP toasts), `ui` (Card, Button, Badge, ProgressBar, SectionTitle, EmptyState, modal), `charts` (theme-aware Recharts), `Icon` (lucide set + Sun/Monitor), `ExercisePicker` (new), `ReferenceBodyFocus`, `ChallengeCarousel`, `ChallengeCard`, `GuidedSessions`, `game`, `quest-detail`, `avatar-customizer`, `RestTimerPill`, `ErrorState`.

Lib: `theme`, `nav`, `store` (theme default `system`, persist v2 + migrate), `hooks`, `utils`, `workouts`, `exercise-browser`, `reference`.

## 4. Files created / modified / removed

Created:
- `src/lib/theme.ts`, `src/lib/theme.test.ts`
- `src/lib/nav.ts`, `src/lib/nav.test.ts`
- `src/components/ExercisePicker.tsx`
- `docs/COMPLETION_REPORT.md` (this file)

Modified (key):
- `src/app/layout.tsx` (pre-paint theme script, viewport themeColor media array, suppressHydrationWarning)
- `src/app/globals.css` (full dark token block, `--color-on-signal`, `--color-overlay`, dark panel shadows, anatomy dark treatment, theme-aware inputs/hero/share scrims)
- `src/lib/store.ts` (theme default/migration/version, equipCosmetic mapping)
- `src/lib/types.ts` (ThemeMode re-export)
- `src/components/app-shell.tsx` (5-area nav, ThemeToggle/ThemeSync)
- `src/components/Icon.tsx` (Sun, Monitor)
- `src/components/charts.tsx` (CSS vars)
- `src/app/page.tsx` (Home dashboard rewrite, Warmups, KPI grid, trimmed recommended)
- `src/app/workouts/page.tsx` (ExercisePicker, plan/day deep link)
- `src/app/progress/page.tsx` (ExercisePicker, Demo Mode note)
- `src/app/sessions/page.tsx` (Explore hub, discovery strip)
- `src/app/settings/page.tsx` (Light/Dark/System selector)
- `src/app/community`, `profile`, `plus`, `achievements`, `quests`, `quest-map`, `coach`, `resources`, `exercises`, `session/[id]`, `report` (token consistency)
- `DESIGN.md`, `docs/WORKOUTS.md` (dark tokens, theme system, nav, layout pass, contrast)
- `public/sw.js` (cache `gymquest-v6` → `v7`)
- `next.config.ts` untouched (no change needed)

Removed: none of the routes or stores; legacy theme values migrated rather than deleted.

## 5. Preserved functionality

- PWA (manifest, service worker, offline cache) intact.
- Supabase / Stripe boundaries untouched (no new payment flows; `/api/checkout`, `/api/portal`, `/api/webhooks/stripe` unchanged).
- Community backend (feed, comments, friends, leaderboard) unchanged in behaviour.
- Exercise database (2,200 external + 8 built-in) and `/api/exercises/external` unchanged; only rendering fixed (no full-catalogue button lists).
- Quest/XP/levels/achievements/streaks/game layer unchanged (now optional progression).
- Data store (`gymquest-demo-v1`, `skipHydration`) unchanged; persist v2 migration keeps old data.
- Report share card keeps fixed white print palette (intentional export).

## 6. Issues found and fixed

- Mobile clipping from `col-span-12` inside single-column grids (16 occurrences) → `col-span-full` + added `grid-cols-1` to Home grid.
- 2,200-exercise render defect on Train/Progress → searchable `ExercisePicker`.
- Fake themes (`midnight`/`aurora`/`ember`, all light paper tints) → real dark theme; legacy values migrate to `system`.
- Hardcoded hex in charts, session rings, radial gradient, game overlay, avatar fallback → CSS vars.
- `text-white`/`text-[#FFFFFF]` on signal → `text-on-signal` (white in light, ink in dark).
- Modal overlay → `--color-overlay`; `ErrorState`/rose badge → danger tokens.
- Home was two layouts / too long → single responsive dashboard with trimmed lists (daily 2, joined 1, recommended 2).

## 7. Test results

- `pnpm typecheck` → pass (no errors).
- `pnpm test` → 14 files / 73 tests pass.
- `pnpm build` → success (EXIT 0), 28 routes generated, all static/dynamic routes compiled.

## 8. Build result

Next.js 16.4.6 production build: compiled in 56s, TypeScript in 100s, 28/28 static pages generated in 10.9s. No errors.

## 9. Mobile screenshots

Captured at 360/390/430/1440 in light + dark for Home, Workouts, Sessions, Progress, Community, Settings (in `/gymquest/docs/screenshots/`). All pages report `overflow=0` at 390px in dark mode (community, profile, plus, achievements, quests, quest-map, coach, resources, exercises, settings, home, progress, sessions, workouts).

## 10. Remaining issues

- Native export remains blocked by `expo-router/_ctx` and `hermesc` SIGILL (out of scope, web-only).
- Stripe webhook needs a public URL; Supabase env may be absent → Demo Mode (intentional fallback).
- RestTimerPill / session overlay shadows use a hardcoded ink rgba; acceptable but could be themed.
- `?theme=` override is QA-only; production users use stored preference.
- No visual regression test harness beyond build + unit tests.

## 11. Next phase

- Run Lighthouse / axe on the production build for the 5 primary routes in both themes.
- Add Playwright visual regression baselines for 360/390/430/1440 × light/dark.
- Tune Home density and masthead further based on real-device QA.
- Wire real Supabase + Stripe webhook in staging and re-verify auth/payment flows.
- Consider virtualising the `/exercises` list if the external catalogue grows beyond ~5k.
