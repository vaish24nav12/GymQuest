# Core workout features

Implemented in both the native Expo app (`/gymquest-mobile`) and the web preview (`/gymquest`).

## Workout-first product framing

The GymQuest name is retained, but the product now leads with training, not gamification:

- **Navigation:** five primary areas — Home, Train (`/workouts`), Explore (`/sessions`), Progress, Community. Quests, Challenge map, Achievements, Resources, Plus, Profile and Settings live in the secondary group.
- **Home:** one responsive dashboard: masthead, today's plan day with its sets, weekly goal, guided sessions, warm-ups, body focus; then snapshot, readiness, the optional challenge loop, community, recommendations and level progress.
- **Header CTA:** "Log workout" replaces "New quest".
- **Metadata and copy:** workout log/plans description; quests are described as optional challenges throughout.
- All quest mechanics (XP, levels, achievements, streaks, quest map) still work unchanged as an optional progression layer.

## What is implemented

### Workout logging
- Quick entry for **exercise, sets, reps, weight and rest seconds**.
- Each logged set is stored in a `workoutSessions` history with a live session grouped by day.
- `lastSetFor()` + `suggestNext()` read previous sessions and suggest **+2.5 kg** or the previous rep target, with the last performance shown inline.
- Sets award a small capped XP amount through the same reward pipeline as activities.

### Exercise library & guidance
- Eight built-in form guides: Goblet Squat, Dumbbell Bench Press, Supported Row, Overhead Press, Deadlift, Plank, Walking Lunge, Dumbbell Curl.
- Each guide has **target muscles**, level (Beginner → Advanced), equipment, step-by-step instructions, safety note and coaching tip.
- Beginner/Intermediate/Advanced filtering on native; form guide modal with a clearly labelled **video / 3D form preview placeholder** (the written guidance is the source of truth).
- Live wger exercise database entries are shown alongside the guided library.

### Custom & pre-built plans
- Three pre-built programs: **Strength Foundation**, **Muscle Builder**, **Conditioning Circuit**.
- Each program has structured days, exercise selection, sets, reps and rest.
- Custom builder creates and activates a named plan with a goal (`strength`, `muscle`, `conditioning`). Goals shape sessions; no calorie or body-weight targets.

### Timers
- **Rest timer** started automatically after logging a set.
- **Interval timer** (configurable work/rest/rounds).
- **Circuit timer** (configurable work/rest/rounds).
- Pause/reset and round/phase tracking; all run with `setInterval` and clean up on unmount.

## Entry points

- Native: Home → **Log workout**; Profile → **Log workout / Training plans / Timers**; Exercise library → **Log a workout**.
- Web: sidebar/bottom tab → **Train** (`/workouts`); Home → **Log workout**; `/workouts` has Log, Plans, Timers and Training data tabs. `/workouts?plan=…&day=…&tab=log` preselects the first exercise of a plan day, and `/workouts?exercise=id` still deep-links from the library.
- Exercise selection on Train and Progress uses a searchable `ExercisePicker` seeded with recent, saved and starter lifts (max ~12 results). The full 2,208-entry catalogue is never rendered as a button list; "Browse the full library" links to `/exercises`.

## Safety and product framing

Guidance emphasises learning, modifications and stopping when something hurts. Plans focus on strength, muscle and conditioning — never body-image or calorie targets. Anime/photo art is decorative, not a body standard.

## Approved exercise catalogue

`/exercises` now browses the complete approved catalogue: **2,208 exercises** (2,200 from the two open datasets plus 8 built-in form guides). It renders 24 at a time with a Load more control so the page stays fast, and filters by search, target muscle, equipment, category, level, source and saved-only state. Sorting by name, level or times logged is available, and active filters can be cleared individually or all at once. Every exercise keeps Save, Log this, My history and its form guide. The live wger sample is retained as a collapsed secondary source.

A pure `src/lib/exercise-browser.ts` module holds the filtering and facet logic, covered by `exercise-browser.test.ts`.

## Research-led upgrades

Reviewed current workout-app patterns (2026): fast set logging with previous set visible, rest timer, saved routines, progressive-overload suggestions, exercise videos/guides, per-muscle weekly sets, personal records and estimated 1RM, and onboarding around goal/equipment/schedule.

Applied to the web app:

- **Progress page** now leads with training streak, sets, personal records, volume, weekly sets per muscle, per-lift estimated-1RM history, active plan and recent workout sessions. XP, levels and badges live in a collapsed optional panel.
- **Coach** is a weekly training planner built from active or pre-built plans: day-by-day exercises, sets × reps × rest, muscle emphasis and scheduled recovery. Readiness is a secondary signal.
- **Exercise library** now uses the built-in form guides with level, muscle and text filters, "Log this" deep links (`/workouts?exercise=id`) and "My history" links (`/workouts?tab=progress&exercise=id`), alongside the wger open database.
- **Onboarding and Settings** collect and persist goal, equipment, training days, session length, units, default rest, weight increment and auto-start rest timer. The workout log uses these defaults and shows converted weights in lb when selected.
- **Analytics helpers** in `src/lib/workouts.ts`: `estimate1RM`, `personalRecords`, `weeklyVolume`, `exerciseHistory`, `trainingStreak`. `suggestNext` accepts a configurable increment.
- Secondary pages (Quests, Challenge map, Achievements, Community, Profile, Resources, Plus) keep their functionality but use challenge/training language so gamification stays optional.
- Added `RotateCcw` and `Timer` to the icon registry.
