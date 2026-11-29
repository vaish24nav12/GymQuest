# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** GymQuest
**Generated:** 2026-11-28 17:34:26
**Category:** Premium fitness training journal (light editorial)

---

## Global Rules

### Color Palette

This project uses the implemented token system in `src/app/globals.css` as the single source of truth.

| Role | Hex | Token |
|------|-----|-------|
| Primary / Signal | `#0E5C4B` | `--color-signal` |
| On Primary | `#FFFFFF` | — |
| Secondary ink | `#15181A` | `--color-chalk` / `--color-ink` |
| Background | `#F5F3EE` | `--color-bg` |
| Card | `#FFFFFF` | `--color-surface` |
| Well | `#EFEDE7` | `--color-surface-2` |
| Muted text | `#5F6462` | `--color-muted` |
| Quiet text | `#676C69` | `--color-dim` |
| Hairline | `#DEDAD1` | `--color-line` |
| Control boundary | `#8E887C` | `--color-line-strong` |
| Destructive | `#B3261E` | `--color-danger` |

**Colour notes:** warm paper + white cards + ink type + one deep forest green signal. No second hue, no neon, no gradient washes. Green text tokens (-100/-200/-300) are dark green on light surfaces; -50 is a pale tint background only.

### Typography

- **Heading / editorial font:** Instrument Serif (weight 400, sentence case, tight tracking)
- **Body / numerals:** Inter (tabular lining numerals for all data)
- **System labels:** IBM Plex Mono (10px, uppercase, 0.14em tracking)
- **Google Fonts:** Instrument Serif + Inter + IBM Plex Mono (imported in `globals.css`)
- **Rule:** serif for headings and one focal number per screen; sans for UI and all tabular data; mono only for system metadata.

### Spacing Variables

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #B45309;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #1E3A5F;
  border: 2px solid #1E3A5F;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #F8FAFC;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #1E3A5F;
  outline: none;
  box-shadow: 0 0 0 3px #1E3A5F20;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Swiss Modernism 2.0

**Keywords:** Grid system, Helvetica, modular, asymmetric, international style, rational, clean, mathematical spacing

**Best For:** Corporate sites, architecture, editorial, SaaS, museums, professional services, documentation

**Key Effects:** display: grid, grid-template-columns: repeat(12 1fr), gap: 1rem, mathematical ratios, clear hierarchy

### Page Pattern

**Pattern Name:** Newsletter / Content First

- **Conversion Strategy:** Keep the form to the fields actually required and link to a sample issue. Show a subscriber count only when it is current, verified, and dated; otherwise use qualitative social proof.
- **CTA Placement:** Hero inline form + Sticky header form
- **Section Order:** Hero (Value Prop + Form) > Recent Issues/Archives > Social Proof (Subscriber count) > About Author

---

## Anti-Patterns (Do NOT Use)

- ❌ Low contrast
- ❌ Visual clutter
- ❌ motion-heavy chrome

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile

---

## Project-specific grid rules

- Every screen is built on a 12-column grid with a 24px gutter (`grid-12`, `--grid-gutter`).
- Content is centred in `grid-shell` (max 1400px) with adaptive gutters `clamp(16px, 4vw, 48px)`.
- Related stats live in one `ruled-grid` panel, not separate cards.
- Section headings use `section-code` (mono eyebrow) above a `display` serif title inside `section-head`.
- Mobile is one disciplined column with 16px gutters and 24-32px section rhythm; no orphan half-width cards.
- White panels sit on paper with one hairline and one soft shadow; lists use hairline dividers.

## Project-specific anti-patterns

- No dark overlays (`bg-black/*`) on light surfaces, no white text on paper, no `text-white` except on green buttons.
- No `font-extrabold` on the serif display face; weight 400 only.
- No invented metrics, testimonials or awards. No emoji as icons.
