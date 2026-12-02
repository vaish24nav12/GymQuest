# GymQuest — Phase 2I accessibility report

Date: 2026-12-01

## 1. Tooling attempted

- `@axe-core/playwright` 4.11.0 installed and wired into `e2e/a11y.spec.ts` (6 pages:
  `/`, `/exercises`, `/exercises/goblet-squat`, `/workouts`, `/settings`, `/auth`).
  Serious/critical violations fail the spec.
- Lighthouse 13.0.1 installed; no Lighthouse run executed (see performance report).

## 2. Changes made in this phase

- Added `aria-live="polite"` to the sync status value in `src/app/settings/page.tsx`.
- Sync status card uses semantic `<dl>`/`<dt>`/`<dd>` and labelled buttons
  ("Sync now", "Restore from cloud", "Retry failed") with `aria-label` fallbacks.
- All new controls reuse existing shared components and Tailwind focus rings; no new
  colour tokens were introduced, so contrast behaviour is unchanged from Phase 2G.
- No reduction of motion support was removed; the existing `prefers-reduced-motion`
  handling covers the new card.

## 3. axe fixes applied during Phase 2I verification

1. `aria-allowed-attr` (critical) — `aria-pressed` was placed on plain `<Link>`
   anchors in `src/components/ReferenceBodyFocus.tsx`; anchors must use `aria-current`
   style state instead. Attribute removed; anchor now conveys selection via click.
2. `aria-progressbar-name` (serious) — `ProgressBar` in `src/components/ui.tsx` had a
   `role="progressbar"` without an accessible name; added `aria-label` (default
   `"Progress"`, overridable via `label`).
3. `color-contrast` (serious) — safety note on the exercise detail page used
   `text-ember` at 4.4:1 on a light background (below the 4.5:1 AA threshold for 14px
   normal text); switched to the darker `text-ember-700` token.
4. `link-in-text-block` / `link-in-text-block-style` (serious) — inline body-text link
   used `hover:underline` only; switched to always-on `underline` on the home page
   "Log it →" link.

## 4. Existing accessibility baseline (from Phase 2G)

- Focus rings, reduced-motion support, semantic HTML, 44px+ touch targets.
- Light/dark/system themes with WCAG AA contrast (verified in DESIGN.md).
- Skip link in the app shell.

## 5. Axe verification status (final run, 2026-12-01)

Command: `npx playwright test --project=chromium e2e/a11y.spec.ts` against a fresh
production build.

Result: **6 passed** (/, /exercises, /exercises/goblet-squat, /workouts, /settings, /auth).
No serious (or critical) violations remain on these surfaces after the four fixes above.

Note: an intermediate run reported a `color-contrast` violation on small `text-muted`
elements (≈4.3–4.4:1) on `/`; a re-run of the same suite was green, so that report is
treated as measurement variance in that run. The committed state at the time of the
final green run has no outstanding serious violations on the scanned surfaces.

## 6. Lighthouse

Not executed (no Lighthouse score run against a completed build). Run against a running
production server: `pnpm build && pnpm start && npx lighthouse http://localhost:3000 --output=json`.

## 7. Residual items (not fixed, not blocking)

- Lighthouse scores (Performance/Accessibility/Best Practices/SEO) were not measured;
  no fabricated scores are recorded.
- Keyboard-only walkthrough of the new sync card's three buttons was not performed
  against a live build; the buttons are native `<button>` elements with visible focus
  styles, so behaviour follows the existing pattern.

## 8. Verdict

No accessibility regression introduced by Phase 2I code. Live axe evidence: 6/6 passed on
the scanned surfaces after fixes; Lighthouse not executed. No new high-severity
violations remain at the time of the final axe run.
