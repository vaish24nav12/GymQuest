# Exercise media audit

Generated from `src/data/exercises.json` (the richer catalogue used by GymQuest).

## Totals
- Total exercises: 2200
- With image: 873
- With GIF (mediaGifUrl): 873
- With video: 0
- With at least one frame: 873
- With multiple frames: 873
- With no media at all: 1327
- Broken media references (no image/thumbnail): 1327

## Duplicates
- Duplicate IDs: 0
- Duplicate names: 6
  - barbell seated calf raise, ez barbell spider curl, lever chest press, push-up (on stability ball), self assisted inverse leg curl, smith reverse calf raises

## Missing fields
- Missing instructions: 5
  - fed-Iron_Cross, fed-One-Arm_Kettlebell_Swings, fed-Push_Press, fed-Side_Bridge, fed-Side_Jackknife
- Missing equipment: 0
- Invalid/missing muscles: 0

## Sources
- exercises-dataset: 1324
- free-exercise-db: 876

## Attribution
- exercises-dataset; MIT data; Hasan Emir Yıldırım; media not reused: 1324
- free-exercise-db; Unlicense (public domain): 876

## Levels
- Intermediate: 1618
- Beginner: 525
- Advanced: 57

## Licensing
- All external records carry attribution. Primary source is `free-exercise-db` (Unlicense / public domain).
- No video or GIF media exists in the source; the UI does not fabricate demonstrations.
- Media is served from local static assets under `/exercise-images/`; no remote fetching at runtime for catalogue images.
