# UX motion applied to GymQuest

The `ux-motion` skill (20 principles) was used to review and refine the whole app. This file records what was applied and what was deliberately left out.

## Applied

| Principle | Where | Choice |
|---|---|---|
| 1 Squash and stretch | Web `.motion-press` on every button and icon button; native `usePressScale` | `scaleX(1.04) scaleY(0.94)` for 120ms on press; text never squashed |
| 3 Stagger | Session cards, Home daily challenges, workout history, exercise grid, weekly planner; native Sessions list | 40–45ms between items, capped at ~300ms; items after #8 arrive together |
| 5 Slow in, slow out | Web tokens `--ease-enter`, `--ease-exit`, `--ease-move` | ease-out on entry, ease-in on exit, ease-in-out for moves |
| 8 Snappy timing | Buttons 120ms, lists 240ms, modal entry 240ms, exit 120ms | Large moves stay under 400ms |
| 11 Origin awareness | Web `Modal` | `origin-bottom` on mobile, `origin-center` on desktop; scales from the card, not the void |
| 12 Fitts's law | Web buttons `min-h-11`, icon buttons 44×44; native buttons `minHeight: 44` | Smaller icons keep larger hit areas |
| 15 Von Restorff | Home "Log the work" card, Start today's session CTA | One standout action per view |
| 16 Doherty threshold | Press feedback on every control; existing skeletons/optimistic XP | Visible response within 100ms |
| 17 Interruptible motion | CSS transitions and Animated springs only; no reversing keyframes | Menus/drawers/toggles can retarget mid-flight |
| 18 Fast closing | Web `Modal` and Xp toast exit | Exit 120ms vs entry 240ms |
| 19 Peak-end | Session player completion | Drawn checkmark + short scale pop when a flow ends |
| 20 Frequency of use | Reduced-motion overrides in CSS and native `AccessibilityInfo.isReduceMotionEnabled()` | Frequent controls barely move; opt-outs get no motion |

## Deliberately not used

- **2 Anticipation / 9 Exaggerated feedback** — reserved for rare, meaningful moments; adding them to every tap would violate principle 20.
- **4 Follow through / 7 Secondary action** — used only where the player has a real success moment; no competing decorative motion.
- **6 Arcs** — all app moves are short (<40px) or axis-aligned.
- **10 Solid drawing in 3D** — the product is a flat instrument panel; tilting cards would fight the design system.
- **13 Rubber banding** — no drag-to-edge interactions exist in the app.
- **14 Hick's law** — already handled by Home → More collapse and grouped settings tabs.

## Quick checks

- Every animation has a reason: feedback, orientation, or emphasis.
- Closing is faster than opening.
- Popovers/modals grow from their trigger.
- Nothing moving blocks input.
- UI responds within 100ms to taps.
- `prefers-reduced-motion` and the OS reduce-motion setting turn movement off.
