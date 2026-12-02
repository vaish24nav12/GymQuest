# GymQuest — Phase 2J performance report

Date: 2026-12-02
Baseline commit: `b72c486`
Environment: production build (`pnpm build && pnpm start`) at `http://localhost:3000`,
live Supabase configuration, headless Chromium 159 (Playwright build), Linux arm64
container (7.8 GB RAM, shared CPU).

Two independent measurements were taken:

1. **Lighthouse 13.6.0** on `/auth` (the only page reachable without a session), desktop
   preset and default mobile preset with simulated throttling.
2. **Playwright navigation timing + PerformanceObserver** on authenticated desktop
   routes, unthrottled, two passes each.

## 1. Verdict

| Question | Answer |
| --- | --- |
| Is the JS payload acceptable? | **No** — a single 1.9 MB (compressed) chunk is shipped to `/auth` |
| Is layout stable? | **Yes** — CLS 0 in every measurement |
| Is the app fast on a desktop LAN? | Borderline — LCP 0.7–2.4 s, but one 670 ms long task on `/progress` |
| Is it fast on a throttled mobile profile? | **No** — LCP 17.0 s, TBT 9.4 s in Lighthouse mobile |
| Are there avoidable SEO/console defects? | **Yes** — `robots.txt` is redirected to `/auth`, `favicon.ico` 404s |

## 2. Lighthouse — `/auth`

| Category | Desktop | Mobile |
| --- | --- | --- |
| Performance | **42** | **36** |
| Accessibility | 100 | 100 |
| Best practices | 96 | 96 |
| SEO | **91** | **91** |

Core metrics:

| Metric | Desktop | Mobile |
| --- | --- | --- |
| First Contentful Paint | 0.7 s | 1.9 s |
| Largest Contentful Paint | **4.0 s** | **17.0 s** |
| Total Blocking Time | **2,250 ms** | **9,370 ms** |
| Cumulative Layout Shift | **0** | **0** |
| Speed Index | 2.9 s | 8.4 s |
| Time to Interactive | 5.0 s | — |
| Max potential First Input Delay | 1,240 ms | — |
| Server response time | 260 ms | 60 ms |
| Total byte weight | 2,276 KiB | 2,268 KiB |

Diagnostics:

- **Scripts: 11 requests, 2,144 KiB** of the 2,268 KiB total.
- Fonts: 5 requests, 92 KiB. Stylesheets: 15 KiB. Images: 0.
- `mainthread-work-breakdown`: **5.8 s**; `bootup-time`: **2.8 s**;
  `unused-javascript`: 113 KiB; `legacy-javascript`: 14 KiB.
- `render-blocking-insight`: ~500 ms potential saving.

## 3. The dominant payload finding

One chunk dominates every route:

```
/_next/static/chunks/2tm7r1-xi3707.js   1,920 KiB transfer (gzip)
                                        10,762,025 bytes uncompressed
```

It is not a framework vendor chunk. It contains the exercise catalogue:

| Marker in the chunk | Count |
| --- | --- |
| `equipment` | 4,413 |
| `instructions` | 3,544 |
| `Barbell Bench Press` | 5 |
| `Goblet Squat` | 2 |

Root cause: `src/lib/exercise-data.ts` imports the full dataset

```ts
import exerciseData from "../data/exercises.json";
export const EXTERNAL_EXERCISE_GUIDES = exerciseData as ExerciseGuide[];
```

and `src/lib/store.ts` (via `src/lib/workouts.ts` → `EXERCISE_GUIDES`) is imported by
the auth page, the app shell and every screen. `src/data/exercises.json` is **15.7 MB on
disk / 7.9 MB minified JSON / 2,200 entries**, with per-exercise instructions, muscles,
frames and video metadata. All of it is parsed on the client before first paint.

The browser receives ~1.9 MB compressed and must parse ~10.7 MB of JavaScript for a
sign-in form. That is the main cause of the TBT and LCP numbers above, and it scales
with every route.

**Fix direction (not applied):** split the catalogue into a small client index
(`id`, `name`, `primaryMuscle`, `equipment`) and a server-side/lazy detail loader;
remove `instructions`, frames and video metadata from the client bundle; import the
JSON with a server-only boundary; and code-split `/auth` away from the store where
possible.

## 4. Authenticated navigation timing (unthrottled desktop)

Two passes per route after sign-in. Values in ms; LCP/CLS measured with
`PerformanceObserver`, long tasks counted from `longtask` entries.

| Route | TTFB | FCP | LCP | CLS | Load | Long tasks (max) |
| --- | --- | --- | --- | --- | --- | --- |
| `/auth` (pass 1/2) | 20 / 21 | 976 / 628 | 1,196 / 668 | 0 / 0 | 667 / 388 | 1 (87) / 1 (78) |
| `/` | 259 / 248 | 1,080 / 1,428 | 1,540 / 1,848 | 0 / 0 | 624 / 1,033 | 5 (149) / 4 (130) |
| `/exercises` | 206 / 195 | 1,416 / 1,452 | 1,712 / 1,660 | 0 / 0 | 877 / 952 | 5 (199) / 5 (210) |
| `/workouts` | 633 / 624 | 1,508 / 1,260 | 1,748 / 1,400 | 0 / 0 | 1,049 / 904 | 3 (119) / 3 (76) |
| `/settings` | 296 / 212 | 892 / 932 | 1,052 / 1,064 | 0 / 0 | 492 / 611 | 2 (96) / 3 (172) |
| `/progress` | 516 / 251 | 1,600 / 976 | 2,368 / 1,472 | 0 / 0 | 1,182 / 586 | 4 (**670**) / 3 (414) |

Notes:

- TTFB of 200–750 ms is server-side Supabase work (preferences, sessions, subscription)
  plus hydration endpoints. On `/workouts` it is consistently ~625 ms across passes.
- `/progress` has a 670 ms long task on the first pass — the largest main-thread stall
  observed. It is consistent with parsing/aggregating the catalogue plus chart data.
- CLS is 0 everywhere, which is genuinely good.
- Absolute values are localhost and unthrottled; they are a lower bound for real
  devices.

## 5. Other measured defects

| # | Finding | Evidence | Impact |
| --- | --- | --- | --- |
| P1 | 1.9 MB compressed / 10.7 MB raw JS chunk on every route | Lighthouse `network-requests`; chunk inspection | **High** — LCP/TBT |
| P2 | `favicon.ico` returns **404** | Lighthouse console error + network panel; no `public/favicon.ico` or `app/icon` | Low — console noise, polish |
| P3 | `robots.txt` returns **307 → `/auth?next=%2Frobots.txt`** | `curl -i /robots.txt`; Lighthouse SEO 91 (`robots-txt` invalid) | Medium — crawlers cannot read it |
| P4 | No source maps for large first-party JS | Lighthouse `valid-source-maps` failed (best practices 96) | Low — production debugging |
| P5 | Render-blocking requests ~500 ms; 113 KiB unused JS | Lighthouse insights | Medium |
| P6 | Mobile LCP 17 s / TBT 9.4 s under Lighthouse mobile throttling | Lighthouse mobile run | **High** for a phone-first fitness app |

`/auth` is the only public page, so Lighthouse could not measure the authenticated
screens directly. The Playwright timings in §4 cover those without exposing a session
cookie to a command line.

## 6. Caveats

- The container is CPU-shared and was running the Playwright suite earlier in the
  session; Lighthouse absolute scores can move by several points between runs. The
  payload size and the `/profile` accessibility results are deterministic; the exact
  TBT is not.
- Mobile Lighthouse uses simulated slow 4G + 4× CPU throttling, which is deliberately
  pessimistic. It is still the standard way to estimate a mid-range phone.
- No production CDN, HTTP/2 or Brotli measurement was possible from this environment;
  `next start` served gzip. Brotli/CDN would reduce transfer but not parse cost.
- No load testing, database query profiling or memory profiling was performed.
- No real-device (iOS/Android) run was performed.
