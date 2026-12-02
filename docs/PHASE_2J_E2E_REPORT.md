# GymQuest — Phase 2J end-to-end report

Date: 2026-12-02
Baseline commit: `b72c486`
Environment: production build (`pnpm start`) with the live `.env.local`, served at
`http://localhost:3000`. Playwright 1 worker, chromium (Desktop Chrome) and mobile
(Pixel 5) projects, `PLAYWRIGHT_BASE_URL=http://localhost:3000`.

## 1. Verdict

| Item | Result |
| --- | --- |
| Suite runs to completion | Yes |
| Result | **16 passed, 20 failed, 36 total**, exit code **1**, 15.3 minutes |
| Are the failures product regressions? | **No** — they are demo-mode assumptions that do not hold in the live environment |
| Does the suite validate the live environment? | **No** |
| Does the suite validate accessibility on protected routes? | **No** — the axe tests silently scan the auth page (see §4) |

The suite is not environment-aware. It passes in demo mode and fails almost entirely
against a Supabase-configured build, which is the mode production runs in.

## 2. Results by group

| Group | Passed | Failed |
| --- | --- | --- |
| `axe:` (6 routes × 2 projects) | 12 | 0 |
| `GymQuest smoke` (5 tests × 2 projects) | 2 | 8 |
| `GymQuest synchronisation lifecycle` (6 tests × 2 projects) | 2 | 12 |

Failed tests (each in both projects):

- `exercises page renders`
- `exercise detail renders`
- `settings renders theme selector`
- `auth page renders demo mode`
- `persisted workout history survives a reload`
- `hydrates from the cloud and uploads a logged set`
- `a failed upload stays queued for the owning account`
- `signing out parks queued work instead of deleting it`
- `switching accounts never runs the parked account's operations`
- `retries a failed upload after the backoff window`

Passed tests:

- `home renders` (both projects) — `/` is public after the redirect to `/auth`, and the
  document title is still GymQuest.
- `persisted routines survive a reload` (both projects) — this test only reads and
  writes `localStorage`; it never needs the protected UI to render.

## 3. Root cause of the failures

The proxy (`src/proxy.ts`) redirects every non-public path to
`/auth?next=…` when there is no Supabase session cookie. The suite does not create a
session; it seeds `localStorage`:

```ts
// e2e/smoke.spec.ts
await seedState(page, { isAuthenticated: true, isDemo: false, user: baseUser });
```

`localStorage` is not an auth cookie, so every protected navigation lands on `/auth`.
The observed errors are all “element not found” after a 30 s timeout:

- `getByText(/Exercises/i)` not visible
- `getByRole("heading", { name: /Goblet Squat/i })` not visible
- `getByRole("tab", { name: /Accessibility/i })` never appears
- `getByRole("heading", { name: /Demo Mode/i })` not present (live build has no demo
  banner)
- `getByText(/7 reps/)` not visible
- `getByRole("button", { name: "Log set" })` never appears, so the cloud mock is never
  exercised

The mocked cloud (`page.route("**/api/**")`) is also bypassed: the proxy answers the
navigation before the page mounts, so the app never reaches its sync code. That is why
the six synchronisation tests cannot pass in this mode even though their logic is
covered by the unit suite.

`playwright.config.ts` has `reuseExistingServer: true` and no environment override, so
running it against a live-configured server silently reuses that server instead of
starting a demo-mode one. In CI the same command would run `pnpm build && pnpm start`
against whatever `.env.local`/CI secrets are present, which is a reproducibility risk.

## 4. The axe tests pass on the wrong page

`e2e/a11y.spec.ts` does:

```ts
await page.goto(path);
const results = await new AxeBuilder({ page }).analyze();
```

It never asserts the final URL. In the live environment every protected path resolves
to `/auth`:

| Requested | Landed | Scanned |
| --- | --- | --- |
| `/` | `/auth?next=%2F` | Sign-in page |
| `/exercises` | `/auth?next=%2Fexercises` | Sign-in page |
| `/exercises/goblet-squat` | `/auth?next=%2Fexercises%2Fgoblet-squat` | Sign-in page |
| `/workouts` | `/auth?next=%2Fworkouts` | Sign-in page |
| `/settings` | `/auth?next=%2Fsettings` | Sign-in page |
| `/auth` | `/auth` | Sign-in page |

So “12 passed” means “the sign-in page has no serious violations, twelve times”. The
suite reports green while the real screens are never scanned. This is a **high-severity
test-design defect**: it creates false confidence in exactly the environment that
matters.

An authenticated re-scan (see `PHASE_2J_ACCESSIBILITY_REPORT.md`) does find serious
violations on `/profile` and moderate landmark issues on mobile, so the green result is
not merely redundant — it hides real findings.

## 5. What the suite does and does not prove

Proven by this run:

- The app boots in Supabase mode without a server error.
- `/auth` renders and its title is correct.
- `/auth` has no serious axe violations at 1280 px and 390 px.
- `localStorage` persistence of routines works across reloads.

Not proven by this run:

- Any protected page renders correctly in live mode.
- Cloud hydration, upload, retry, sign-out parking or account switching against the
  live API.
- Accessibility of any protected page.
- Authentication (the suite never signs in).

## 6. Required changes (not applied in this audit)

1. Make the environment explicit. Either run the suite with the Supabase public
   variables unset (a dedicated demo build) or add a live project with seeded fixtures.
   Do not let `reuseExistingServer` pick up an arbitrary server.
2. Add a live E2E project that signs in with a seeded test identity, asserts the final
   URL, and cleans up its rows.
3. Make every a11y test assert `new URL(page.url()).pathname === path` before scanning.
4. Move the sync-lifecycle tests to a suite that can intercept API calls after a real
   session exists, or keep them as unit/integration tests (they already are covered by
   `offline-sync.test.ts` and `sync-merge.test.ts`).
5. Remove the `Demo Mode` heading assertion from the shared suite; it is a demo-build
   assertion, not a product invariant.

## 7. Reproduction

```
PLAYWRIGHT_BASE_URL=http://localhost:3000 pnpm exec playwright test --reporter=list
# 16 passed, 20 failed, exit 1, 15.3m
```

The server was the same production build used for the API and RLS probes, so this is
the real configured environment, not a mock.
