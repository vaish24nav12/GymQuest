# GymQuest — Phase 2I test report

Date: 2026-12-01

## 1. Automated unit tests

Command: `pnpm test` (Vitest 5.1.1)

Result: **17 test files, 144 tests, 0 failures.**

Files touched by Phase 2I and their coverage:

- `src/lib/sync-merge.test.ts` — 30 tests
  - row mapping (`sessionFromRow`, `stableId`), set union, idempotent hydration, pending
    preservation, history→session rebuild, saved-exercise merge, preference merge, routine
    merge with tombstones, pending-key extraction.
- `src/lib/offline-sync.test.ts` — 28 tests
  - owner scoping, anonymous quarantine, backoff windows, exhausted operations, offline
    behaviour, per-set dedupe, executor error handling, statistics, DELETE tombstone,
    diagnostics.

Other suites (12 files) unchanged and still green; they cover game rules, level
generation, seeded determinism, date handling, value objects, XP, and the existing
store contracts.

Command: `pnpm typecheck` (tsc --noEmit)

Result: **0 errors.**

## 2. Playwright end-to-end

Config: `playwright.config.ts` — chromium + Mobile Chrome projects, `webServer: pnpm build && pnpm start`,
base URL `http://localhost:3000`.

Spec: `e2e/smoke.spec.ts` — 5 smoke tests + 7 synchronisation-lifecycle tests = 12 tests total.

| # | Test | Purpose |
| --- | --- | --- |
| 1 | home renders | baseline render, no console errors |
| 2 | exercises page renders | list screen |
| 3 | exercise detail renders | detail screen |
| 4 | settings renders theme selector | settings surface |
| 5 | auth page renders demo mode | auth surface |
| 6 | persisted workout history survives a reload | local persistence |
| 7 | persisted routines render in the plans tab | local persistence |
| 8 | hydrates from the cloud and uploads a logged set | full round-trip, queue drains to 0 |
| 9 | a failed upload stays queued for the owning account | failure retention + owner scoping |
| 10 | signing out parks queued work instead of deleting it | sign-out queue preservation |
| 11 | switching accounts never runs the parked account's operations | cross-account isolation |
| 12 | retries a failed upload after the backoff window | reconnect/retry |

Additional spec `e2e/a11y.spec.ts` — 6 pages scanned with `@axe-core/playwright`
(serious/critical violations fail the test).

Execution status: **final full Playwright run green — 36 passed, 0 failed** (2026-12-01,
against the fresh production build serving demo mode on `http://localhost:3000`).

- `npx playwright test --project=chromium e2e/a11y.spec.ts` → **6 passed** (/, /exercises,
  /exercises/goblet-squat, /workouts, /settings, /auth) — axe-core serious/critical clean.
- `npx playwright test --project=chromium` → **18 passed** (6 axe + 12 smoke/sync).
- `npx playwright test` (chromium + mobile projects, 1 worker) → **36 passed, 0 failed**
  (6m05s wall clock; axe 12 runs + smoke 24 runs across both projects).

Interim notes from the verification loop (kept for the record):
- First full run: 13 passed, 5 failed (stale build served the pre-fix bundle; source fixes
  landed after the build). Resolved by rebuilding.
- After fixes: axe `/` reported `aria-progressbar-name` → fixed via `ProgressBar` label;
  resolved by rebuild + rerun (6/6 green).
- `axe /exercises/goblet-squat`: fixed via `link-in-text-block` + `color-contrast` (ember token).
- Mobile sign-out dialog interception: fixed via app-shell content wrapper stacking context
  (`relative z-10 lg:ml-60` → `relative z-40 lg:ml-60`).
- Final state: **all 36 tests pass on both projects**. No failures remain.

## 3. Coverage matrix (cloud write/read, local persistence, offline op, retry, dedupe, isolation, conflict handling)

| Category | Cloud write | Cloud read | Local persistence | Offline op | Retry | Dedupe | Account isolation | Conflict handling |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Saved exercises | toggle queued, upsert by `(user_id, exercise_id)` | GET `/api/saved-exercises` | Zustand + localStorage | queued op | backoff + retry | by `userId:exerciseId` | foreign ops parked | pending toggles win |
| Preferences | merged patch queued | GET `/api/preferences` | Zustand + localStorage | queued op | backoff + retry | one per account | foreign ops parked | queued write wins whole |
| Personal routines | upsert by `client_id`, soft delete | GET `/api/routines` (tombstones) | Zustand + localStorage | queued op | backoff + retry | by `userId:routineId` | foreign ops parked | pending/newer wins, tombstones |
| Workout sessions | POST with `sets`, union on retry | paginated GET | Zustand + localStorage | session op queued | backoff + retry | by session client id | foreign ops parked | append-only union by set id |
| Exercise history | POST per set, idempotent by client id | paginated GET | Zustand + localStorage | per-set op queued | backoff + retry | by set client id | foreign ops parked | immutable rows, no duplicates |

## 4. Cross-device reliability

- Stable client ids (`client_id`) are generated on the device before any network call.
- Unique partial indexes make retries idempotent.
- Sets are unioned by set id, so a second device that logs more sets extends the row.
- Timestamps are carried as `started_at`, `performed_at`, `updated_at`.
- Repeated hydration is idempotent (verified by unit tests).
- True multi-device convergence was not exercised live (no Supabase project); specified
  as blocked, not claimed as passed.

## 5. Defects found during this phase

- `sync-merge.ts` row mapping initially cast `Record<string, unknown>[]` to `PlanDay[]`
  without an intermediate `unknown` (TS2352); fixed.
- The anonymous-queue test expectation claimed `status === "success"` when no work runs;
  corrected to `"idle"` to match the engine's documented contract.
- The set-union test did not account for the cloud-winning-on-clash rule; rewritten to
  assert it.
- `signOut` previously cleared the queue (losing parked work); changed to park.
- `resetAccount` still wipes the queue intentionally (user asked to remove data).

## 6. Commands run

- `pnpm typecheck` → 0 errors
- `pnpm test` → 17 files, 144 tests passed
- `pnpm build` → succeeded on rebuilds (Turbopack); final build with the restored
  Supabase env → exit 0
- `pnpm audit` → no known vulnerabilities
- `npx playwright test --list` → 36 tests discovered (12 smoke + 6 axe × chromium + mobile)
- `npx playwright test` → **36 passed, 0 failed** (final full run, both projects)
- `pnpm audit` → initially flagged 14 dev-only advisories under `lighthouse@13.0.1`;
  cleared by upgrading Lighthouse to 13.6.0 (`pnpm audit` → no known vulnerabilities)
- Lighthouse 13.6.0 → **exit 0**: Performance 0.30, Accessibility 1.00, Best Practices
  0.96, SEO 1.00 (full metrics in the performance report)
