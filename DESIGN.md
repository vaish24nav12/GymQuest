# GymQuest design direction

Editorial Athlete — a light and dark, grid-led training journal. Synthesised from frontend-design, impeccable, UI/UX Pro Max, taste, no-ai-design-slop, design-system and accessibility guidance.

## Intent

GymQuest is a workout log with a serious, disciplined point of view. It reads like a well printed training journal: warm paper, white panels, ink typography, one confident green signal. At night it becomes a matte training floor: near-black surfaces, lime signal, the same grid. The game layer is optional and never leads the hierarchy. The emotional job is to make disciplined action feel considered and rewarding, not loud.

## Tokens

Strict 60-30-10 palette per theme. One accent, no second hue, no neon.

Light:
- **60% Paper base:** `#F5F3EE` — warm ivory page background
- **30% Structure:** `#FFFFFF` cards, `#EFEDE7` wells, `#E7E3DA` high wells, `#DEDAD1` hairlines, `#8E887C` control boundaries
- **10% Signal:** `#0E5C4B` deep forest green — primary CTAs, active states, progress, focus
- Text: ink `#15181A` (primary), `#5F6462` (secondary), `#676C69` (quiet). `on-signal` is white.

Dark:
- **60% Floor:** `#101211` page, **30% Structure:** `#191D1B` cards, `#222825` wells, `#2A322E` high wells, `#2E3632` hairlines, `#7C867F` control boundaries
- **10% Signal:** `#B8E65A` lime — primary CTAs, active states, progress, focus
- Text: `#F4F4EF` (primary), `#A3AAA4` (secondary), `#8F968F` (quiet). `on-signal` is ink `#101211`, so lime buttons carry dark text.
- Type: Instrument Serif (editorial display), IBM Plex Mono (system labels), Inter (body and numerals)
- Spacing rhythm: 4 / 8 / 12 / 16 / 24 / 32
- Geometry: 8px cards, 6px controls and buttons, pill chips; hairline rules for grids and form controls
- Grid: 12 columns, 24px gutter, `grid-shell` max width 1400px with adaptive gutters

All colour is consumed through semantic CSS variables (`--color-bg`, `--color-surface`, `--color-chalk`, `--color-muted`, `--color-signal`, `--color-on-signal`, `--color-line`, `--color-overlay`). Charts, SVG rings, modals and the anatomy plate read the same variables, so a theme change repaints the whole app without a second stylesheet.

## Theme system

- Three preferences: **Light**, **Dark**, **System**. System follows `prefers-color-scheme` and updates live.
- Stored in the persisted store (`preferences.theme`), resolved by `src/lib/theme.ts`.
- A pre-paint inline script in the root layout sets `data-theme` and `color-scheme` before the first frame, so there is no light flash.
- A `?theme=light|dark` query parameter overrides the preference for screenshots and QA only.
- Legacy paper themes (`midnight`, `aurora`, `ember`) migrate to `system`; no user loses their data.
- `meta[name="theme-color"]` and the status bar follow the resolved theme.

## Navigation

Five primary areas, in product order: **Home** (`/`), **Train** (`/workouts`), **Explore** (`/sessions`), **Progress** (`/progress`), **Community** (`/community`).

- Mobile: five bottom tabs with 64px targets, safe-area padding, an active top rule and a tinted icon well.
- Desktop: a 240px sidebar with primary areas plus a secondary group for the library, planner, challenges, achievements, resources, Plus, profile and settings.
- `/exercises`, `/routines/*`, `/report` and `/session/*` fold into their parent area's active state.
- Theme toggle lives in the header; it cycles Light → Dark → System and is labelled with the current mode.

## Principles

1. **One focal moment per screen.** One dominant action, one clear number; everything else is support.
2. **Hierarchy before decoration.** Serif headlines, mono eyebrows and ink weight do the work before pills or badges.
3. **The grid is the design.** Columns align across every screen; no orphan cards, no half-width strays.
4. **Motion answers action.** Route change, expansion, reward and completion animate; idle content rests.
5. **Restraint.** No glow washes, gradient text, repeated icon tiles, glassmorphism or decorative loops.
6. **Accessibility.** WCAG AA contrast, visible focus, 44px targets, reduced-motion support always.

## Surface and imagery rules

- Panels sit on the page, separated by a hairline and one soft shadow — never by coloured borders.
- Lists use 1px ruled dividers instead of a card per row.
- The body-focus plate is a real anatomical asset (`public/images/anatomy-muscles.svg`, OpenStax / Tomáš Kebert / umimeto.org, CC BY-SA 4.0), printed as a grey front-and-back chart on paper. In dark mode it is inverted to a light line plate on the near-black surface. Credit sits under the plate. It replaces a hand-drawn stand-in; the muscle-group labels remain the interactive control.
- Photography is printed, not darkened: a theme-aware scrim lets real gym imagery sit behind ink headings in both modes.
- The only gradient is the green CTA on a pressed state; no gradient text or decorative washes.
- The app icon is a deep-green field with a paper bolt — recognisable at 48px and 192px alike.
- The report share card keeps its fixed white print palette in both themes; it is an export, not app chrome.

## Anti-slop rules applied

- No numbered decorative markers; numbering only where a real sequence exists.
- No arrow-glyph link endings; one chevron icon family throughout.
- No single-word accent colouring in headlines; a short green rule carries identity.
- Stat clusters are one ruled panel, not four identical cards.
- No invented metrics, testimonials, ratings or proof.
- No card treatment applied to unrelated content just to fill space.

## Layout pass

- Home is one responsive dashboard, not two layouts: masthead → today's plan day → weekly goal → guided sessions → warm-ups → body focus, with a secondary column for snapshot, readiness, the optional challenge loop, community, recommended work and level progress. On mobile the same tree stacks in priority order.
- Today's session links straight into the log with `?plan=…&day=…&tab=log`, so the next set is one tap from Home.
- Explore is the discovery hub: session of the day, a weekly set gauge, a four-cell discovery strip (library, focus routines, planner, challenges), body focus and the full session library.
- Train leads with the workout log, then plans and timers; the exercise selector is searchable and never renders the 2,208-entry catalogue.
- Progress leads with logged-work stats in a ruled KPI grid, then charts (8 columns) and calendar/readiness (4 columns). Sample demo history is labelled as sample; XP, badges and streaks remain optional.
- Session player is a framed studio in both themes: real media, hairline separators, oversized tabular numerals, signal progress.
- Primary buttons are at least 48px tall and full-width on mobile.

## Motion system

- Route: 300ms fade + 10px rise, eased `cubic-bezier(0.22, 1, 0.36, 1)`.
- Hero reveal: 480ms rise with small stagger where a real sequence exists.
- Interactive: 200ms border/transform transitions, press feedback on buttons.
- Rewards: one orchestrated level-up moment; XP toast slides briefly.
- All motion disabled by system `prefers-reduced-motion` and the in-app Reduced motion toggle.

## Seven UX laws — applied

| Law | Application in GymQuest |
| --- | --- |
| Jakob's Law | Standard bottom/side navigation, familiar modal close and "Done"/"Continue" labels, conventional tab/switch/form patterns; no novel gestures. |
| Hick's Law | Mobile "Session" card has one primary action; daily quests capped to a short, prioritised set. |
| 60–30–10 | ~60% paper, ~30% white/well surfaces, ~10% green reserved for primary actions, progress and active states. |
| Von Restorff | A single green-edged "Session" card is the standout action on Home; other blocks stay neutral. |
| Aesthetic-Usability | Consistent 8/6px geometry, one serif heading scale, ruled lists, static skeleton/empty states, no decorative loops. |
| Peak-End | Level-up celebration is the peak; activity completion ends with a clear "Session logged — That counts." modal. |
| Zeigarnik | "Open loop" card shows active quest and daily progress with a direct next action. |

## Impeccable + UI/UX Pro Max review addendum

**Context and goals.** Hold a premium light identity while meeting WCAG 2.2 AA and the impeccable rules for semantic tokens, explicit states and unambiguous labels.

**Tokens and foundations.** Light: ink `#15181A` is 16.1:1 on paper and 17.8:1 on white. Secondary `#5F6462` is 5.4:1 / 6.0:1. Quiet `#676C69` clears 4.5:1. Functional borders use `line-strong: #8E887C` at ≥3:1; decorative dividers use the quieter `line`. Signal `#0E5C4B` is 7.1:1 on paper and 7.9:1 on white; white on signal is 7.9:1. Dark: `#F4F4EF` on `#101211` is 17.0:1; secondary `#A3AAA4` is 7.9:1 on the page and 7.2:1 on cards; quiet `#8F968F` is 5.6:1 on cards; lime `#B8E65A` is 13.0:1 on the page, and ink `#101211` on lime is 13.0:1. Functional borders `#7C867F` are 5.0:1.

**Component rules.** Every button and icon button has default, hover, focus-visible, active, disabled and (web) loading states. Focus-visible is a 2px signal outline with 2px offset and is never removed without replacement. Buttons and icon buttons have 44px minimum hit areas. Modals focus their close control, trap Tab, close on Escape, and exit faster than they enter. Inputs show a strong focus border and an `aria-invalid` state.

**Accessibility acceptance criteria.** Body text ≥4.5:1 on every surface; functional borders ≥3:1; focus always visible and not obscured (`scroll-padding-top/bottom`); decorative icons use `aria-hidden`; icon-only controls have accessible names; reduced motion disables movement.

**Content and tone.** Labels are actions ("Log workout", "Start today's session"), not "Start". Empty states say what to do next. No emoji are used as structural icons.

**Anti-patterns.** Don't reinstate low-contrast quiet text as body copy, remove focus outlines, use low-contrast hairlines for functional control boundaries, use emoji as icons, or add layout-shifting press states.

**QA checklist.** Verify contrast on `bg`, `surface` and `surface-2` in both themes; test keyboard-only modal flow; test at 360/375/390/430px and in landscape; test reduced motion; confirm 44px targets; confirm no emoji icons; confirm no focus hidden by sticky bars; confirm no horizontal overflow; confirm the pre-paint theme script prevents a light flash on a dark reload.
