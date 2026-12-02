# GymQuest — Phase 2J accessibility report

Date: 2026-12-02
Baseline commit: `b72c486`
Tooling: axe-core 4.11.0 via `@axe-core/playwright`, authenticated browser sessions,
desktop 1280 × 900 and mobile 390 × 844 (touch, mobile emulation). Every route was
given 4.5 s after load so hydration and cloud reads completed before scanning.

## 1. Verdict

| Area | Result |
| --- | --- |
| Sign-in page | **Clean** at both sizes |
| Authenticated desktop routes | **2 serious findings on `/profile`**, 1 moderate landmark issue on `/` and `/progress` |
| Authenticated mobile routes | No serious findings; **1 moderate landmark issue on every route** |
| The committed `e2e/a11y.spec.ts` | **Invalid in live mode** — it scans the sign-in page for all six routes |
| Keyboard and screen-reader behaviour | Not tested (axe is structural only) |

The UI is close to accessible, but it is not clean: the profile screen has real contrast
and link-affordance failures, and the mobile shell lacks a `<main>` landmark.

## 2. Method

1. Sign in as isolated test account A (admin-confirmed).
2. For each route: `goto`, wait 4.5 s, run `AxeBuilder.analyze()`.
3. Record every violation with impact and node count; re-run the serious ones with
   selectors and failure summaries.

The committed suite was also run unmodified. It reported 12/12 passing, but the route
probe proved every protected path landed on `/auth`:

```
/ -> /auth?next=%2F
/exercises -> /auth?next=%2Fexercises
/exercises/goblet-squat -> /auth?next=%2Fexercises%2Fgoblet-squat
/workouts -> /auth?next=%2Fworkouts
/settings -> /auth?next=%2Fsettings
/auth -> /auth
```

All six tests therefore scanned the sign-in page. That result is not evidence about the
app screens.

## 3. Results — authenticated, desktop 1280

| Route | Serious / critical | All violations |
| --- | --- | --- |
| `/` | none | `landmark-unique` (moderate, 1 node) |
| `/exercises` | none | clean |
| `/exercises/goblet-squat` | none | clean |
| `/workouts` | none | clean |
| `/settings` | none | clean |
| `/quests` | none | clean |
| `/progress` | none | `landmark-unique` (moderate, 1 node) |
| `/profile` | **`color-contrast` (4 nodes)**, **`link-in-text-block` (1 node)** | same |
| `/auth` | none | clean |

## 4. Results — authenticated, mobile 390

| Route | Serious / critical | All violations |
| --- | --- | --- |
| all nine routes | none | `landmark-one-main` (moderate, 1 node) + `region` (moderate, 4 nodes) |

The mobile shell renders content outside a landmark and has no `<main>`; axe reports
four “region” nodes per page. This is a structural navigation problem for screen-reader
users, not a visual one.

## 5. Serious findings in detail

### A11y-1 — `/profile` rank cards fail contrast (desktop)

The “next ranks” list dims locked cards with `opacity-45`. Text inside them drops below
the 4.5:1 threshold:

| Element | Foreground | Background | Ratio | Required |
| --- | --- | --- | --- | --- |
| Rank name (`Wayfinder`, `Trailblazer`) | `#969798` | `#fbfaf9` | **2.8:1** | 4.5:1 |
| `Level 5` / `Level 10` | `#b7b9b8` | `#fbfaf9` | **1.89:1** | 4.5:1 |

Affected nodes: 4. This is real user-visible text, not decoration.

### A11y-2 — `/profile` link relies on colour alone (desktop)

```html
<a class="text-signal-300 hover:underline" href="/plus">See GymQuest Plus</a>
```

The link is `#0b4a3c` against surrounding `#5f6462` — **1.69:1**, below the 3:1 needed
for a colour-only distinction, and it has no persistent underline. Users with low
vision or colour blindness cannot identify it as a link. WCAG 1.4.1.

### A11y-3 — duplicate landmarks (desktop `/`, `/progress`)

The sidebar `<aside>` has no accessible name, so two landmarks share the same role and
no label (`landmark-unique`). Add `aria-label="Primary"` (or convert to `<nav>` with a
label) and ensure the complementary landmark is distinguishable.

### A11y-4 — no main landmark on mobile (all routes)

`landmark-one-main` + `region` on every mobile route. Wrap the page content in
`<main id="main">` and place the header/nav/footer in their own landmarks. This also
enables a working “skip to content” link.

## 6. What was not tested

- Keyboard-only traversal, focus order, focus visible, focus trapping in dialogs.
- Screen-reader announcements (VoiceOver/TalkBack), live regions for sync status.
- 200 % text zoom / large font clipping.
- Reduced motion behaviour and colour-blind simulation.
- Automated axe does not detect most WCAG 2.2 criteria (target size, dragging,
  consistent help, redundant entry).

These require manual and device testing and are not claimed.

## 7. Required changes

1. Remove `opacity-45` from text-bearing locked cards; dim only the border/icon, or use
   a colour with ≥ 4.5:1.
2. Underline the Plus link by default (not only on hover) or raise its contrast to
   ≥ 3:1 against surrounding text.
3. Add a labelled `<nav>` / `<aside aria-label>` and one `<main>` per page.
4. Fix `e2e/a11y.spec.ts` to assert the landed path before scanning, and add the
   authenticated project so these screens are covered in CI.
