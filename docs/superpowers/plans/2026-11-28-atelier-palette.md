# Atelier Palette Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Re-skin GymQuest from industrial racing-red to a luxury champagne-and-graphite system while keeping the 60% Obsidian base, with zero route, store or behaviour changes.

**Architecture:** All colour is driven by `@theme` tokens in `src/app/globals.css`. Remapping those tokens re-skins every `bg-*`/`text-*`/`border-*` utility in the app in one edit. A short sweep then fixes the ~46 hardcoded hexes and RGBA values in SVG charts, body diagrams, brand assets and the service-worker cache name.

**Tech Stack:** Next.js 15 App Router, Tailwind CSS v4 (`@theme`, `@utility`), TypeScript, Vitest, SVG.

**Spec:** `docs/superpowers/specs/2026-11-28-atelier-palette-design.md`

## Global Constraints

- `--color-bg` MUST remain exactly `#1E1E1E`.
- Accent MUST be `#C8A96A` (champagne gold); no second saturated hue.
- Text MUST be `#EDE8E1` (bone), never `#FFFFFF`.
- Body text contrast ≥ 4.5:1; gold label on gold CTA ≥ 4.5:1.
- No route, store, schema, copy or layout changes.
- `pnpm typecheck`, `pnpm test` (58/58), `pnpm build` must all pass.

## Review Focus

- Gold used on large background areas would break the 60-30-10 ratio → assert gold appears only on `btn-primary`, active rings and chart accents.
- Cool steel hexes left in SVG would produce a mixed-temperature UI → grep for the old palette after the sweep.
- The service worker would keep serving the old CSS → cache name must bump.
- Gold text on graphite surfaces is the weakest contrast pair → verify ≥ 4.5:1.

---

### Task 1: Token layer and surface utilities

**Files:**
- Modify: `src/app/globals.css`

**Interfaces:**
- Produces: `--color-bg`, `--color-surface`, `--color-surface-2`, `--color-surface-3`, `--color-line`, `--color-line-strong`, `--color-chalk`, `--color-muted`, `--color-dim`, `--color-signal{,-50..-950}`, `--color-steel{,-50..-950}`, `--color-ember{,-50..-950}`, `--color-danger`; utilities `panel`, `panel-raised`, `hairline`, `btn-primary`, `btn-ghost`, `btn-danger`, `input-field`, `skeleton`.

- [x] **Step 1:** Replace the `@theme` block with the Atelier table from the spec.
- [x] **Step 2:** Rebuild `panel` / `panel-raised` with 6px radius, inset top light and ambient shadow.
- [x] **Step 3:** Rebuild `btn-primary` as a gold gradient with `#17140E` label and inset highlight; retune ghost/danger/input/skeleton.
- [x] **Step 4:** Retune `aurora` / `ember` themes to surface temperature only; warm the photo overlay tints.
- [x] **Step 5:** Run `pnpm typecheck`.

### Task 2: Component and chart sweep

**Files:**
- Modify: `src/components/charts.tsx`, `src/components/BodyFocus.tsx`, `src/app/sessions/page.tsx`, `src/app/session/[id]/page.tsx`, `src/app/report/page.tsx`

**Interfaces:**
- Consumes: Task 1 tokens.
- Produces: no new exports; SVG literals only.

- [x] **Step 1:** Swap chart gold/muted/bone hexes and area fill.
- [x] **Step 2:** Swap body-diagram idle, joint, fill and lit strokes.
- [x] **Step 3:** Swap session ring, session-card arc, report sparkline.
- [x] **Step 4:** `grep -rIn "#D63031\|#636E72\|#DFE6E9\|154,163,173" src` returns zero.

### Task 3: Brand assets and cache

**Files:**
- Modify: `src/lib/demo-data.ts`, `src/lib/quest-map.ts`, `public/icons/icon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/offline.html`, `public/sw.js`, `src/app/manifest.ts`

- [x] **Step 1:** Swap cosmetic swatches and quest-map colours to the gold ramp.
- [x] **Step 2:** Redraw the app icon: obsidian field, hairline gold ring, gold bolt; export 192/512 PNG.
- [x] **Step 3:** Warm the offline page; bump SW cache to `gymquest-v5`.
- [x] **Step 4:** Keep manifest background/theme at `#1E1E1E`.

### Task 4: Documentation and verification

**Files:**
- Modify: `DESIGN.md`

- [x] **Step 1:** Replace the palette section with Atelier tokens and contrast notes.
- [x] **Step 2:** Run `pnpm typecheck`, `pnpm test`, `pnpm build`.
- [x] **Step 3:** Restart dev server, confirm served CSS contains `--color-signal: #c8a96a` and `--color-bg: #1e1e1e`.
