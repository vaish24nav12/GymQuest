# Atelier — luxury palette and surface pass

Date: 2026-11-28
Status: approved direction (A), implementation in progress

## Intent

GymQuest currently reads as an industrial instrument panel: obsidian base, cool steel, racing-red signal. The product works; the surface reads "sports bar" rather than "members' club". Keep the 60% Obsidian base exactly as it is and rebuild the other 40% so the app feels expensive, calm and tactile without losing mid-set glanceability.

## Why

- The user asked for the app to be "fully aesthetic and luxurious" while keeping Obsidian `#1E1E1E` at 60%.
- Research (2026 luxury-UI guidance) converges on: high contrast, low saturation, one metallic or jewel accent, and a 90/10 restraint rule. Saturated racing red is the single loudest signal and the main thing that reads as inexpensive.
- Dark-first is correct for gym context (dim light, one hand, sweaty taps); this is a re-skin, not a layout change.

## Goals

- 60% Obsidian `#1E1E1E` unchanged.
- 30% warm graphite surfaces + bone text, replacing cool steel + concrete.
- 10% champagne-gold accent, replacing racing red everywhere.
- Layered elevation (inset top light + soft ambient shadow) instead of borders.
- Metallic gradient reserved for primary CTA and progress/active states only.
- WCAG AA: body text ≥ 4.5:1, gold text on obsidian ≥ 4.5:1, button labels ≥ 4.5:1.

## Non-goals

- No route, store, data-model, API or copy changes.
- No typography family change (Barlow Condensed / Inter / IBM Plex Mono stay).
- No layout restructure; spacing may only tighten where the new depth needs room.

## Anti-goals

- Gold used as a background wash or on every heading (would read cheap).
- More than one accent hue competing for attention.
- Pure black `#000` or pure white `#FFF` as surface/text.
- Glow, gradient text, glassmorphism or neon.

## Approach chosen

**A — Atelier (Champagne & Graphite)**, picked by the user over Velvet (bordeaux) and Platinum (monochrome). Gold maps 1:1 onto every existing `signal` token, so the whole app re-skins through the token layer plus a sweep of ~46 hardcoded hexes.

## Design

### Tokens

| Role | Value |
|---|---|
| Base (60%) | `#1E1E1E` Obsidian |
| Surface | `#262524` warm graphite |
| Surface raised | `#2E2C2A` |
| Surface high | `#37332F` |
| Line | `#4A4642` |
| Line strong | `#6B645C` |
| Text | `#EDE8E1` Bone |
| Muted text | `#A8A29A` |
| Dim text | `#8A847C` |
| Accent (10%) | `#C8A96A` Champagne Gold |
| Accent hover | `#B4945A` |
| Accent deep | `#8A6E3D` |
| Label on gold | `#17140E` Obsidian ink |

### Surface language

- Cards: 6px radius, `inset 0 1px 0 rgba(237,232,225,.05)` top light, `0 12px 28px -18px rgba(0,0,0,.7)` ambient shadow.
- Controls: 4px radius, 1px line at 45% opacity.
- Primary CTA: vertical gold gradient `#DCC08A → #C8A96A → #B08F51`, obsidian label, inset white highlight, one soft gold shadow.
- Charts and data viz: gold primary, warm-grey secondary, bone tertiary. No cool blue-grey.

### Theme variants

`aurora` and `ember` keep their keys and only shift surface temperature (cooler graphite / warmer umber). Accent stays gold in every theme, preserving 60-30-10.

### Contrast (computed)

Bone on Obsidian 13.5:1 · Muted on Obsidian 6.5:1 · Gold on Obsidian 7.4:1 · Gold on Surface 6.7:1 · Obsidian ink on Gold 7.9:1.

## Files touched

- `src/app/globals.css` — tokens, utilities, themes, photo tints
- `src/components/charts.tsx`, `BodyFocus.tsx`
- `src/lib/demo-data.ts`, `quest-map.ts`
- `src/app/sessions/page.tsx`, `src/app/session/[id]/page.tsx`, `src/app/report/page.tsx`
- `public/icons/icon.svg` (+ PNG exports), `public/offline.html`, `public/sw.js`
- `DESIGN.md`

## Left to the builder

Exact shadow opacity, gradient stops and radius within the stated ranges; whether the app icon gains a hairline gold ring.
