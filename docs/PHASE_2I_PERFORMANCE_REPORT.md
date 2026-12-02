# GymQuest — Phase 2I performance report

Date: 2026-12-01

## 1. Tooling attempted

- Production build: `pnpm build` (Next.js 16.4.6, Turbopack).
- Lighthouse 13.6.0 installed; **run executed** against the production server
  (`pnpm start` on demo build) at `http://localhost:3000` (navigation mode, Lighthouse
  chrome via the Playwright-installed Chromium binary).
- Bundle analysis was not run.

## 2. Build status

- Final production builds in this phase: **exit 0** (build 1 with Supabase env, demo-mode
  builds, and the last three rebuilds including the ARIA/overlay fixes).
- The Playwright `webServer` (`pnpm build && pnpm start`) runs completed during the final
  verification loop; the E2E suite ran green on top of a fresh build.

## 3. Performance-relevant changes in this phase

- Hydration now paginates sessions and history (`limit=200`, max 500, 10-page client
  cap) instead of fetching everything in one request. This bounds memory and payload
  size on large accounts.
- Queue backoff (1s → 30s) prevents retry storms after a network failure.
- `dedupeQueue` collapses repeated writes per record, so a rapid sequence of set logs
  produces one session operation and one operation per set rather than N duplicates.
- `fetchPages` stops as soon as `nextOffset` is null, avoiding extra round trips.
- No new dependency was added to the client bundle beyond dev-only Playwright/axe/
  Lighthouse.

## 4. Measured Lighthouse results (final run, 2026-12-01)

Command:

```
CHROME_PATH=/root/.cache/ms-playwright/chromium-1255/chrome-linux-arm64/chrome \
  npx lighthouse http://localhost:3000 \
  --output=json --output-path=/tmp/opencode/lighthouse-home.json \
  --chrome-flags="--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage"
```

Result: **exit 0**, report written to `/tmp/opencode/lighthouse-home.json`
(Lighthouse 13.6.0, Chrome via Playwright chromium).

| Category | Score |
| --- | --- |
| Performance | **0.30** |
| Accessibility | **1.00** |
| Best Practices | **0.96** |
| SEO | **1.00** |
| Agentic Browsing | **0.92** |

Performance detail (navigation, `http://localhost:3000`, first run):

| Metric | Value |
| --- | --- |
| First Contentful Paint (FCP) | 1.79 s |
| Largest Contentful Paint (LCP) | 18.95 s |
| Total Blocking Time (TBT) | 11.44 s |
| Cumulative Layout Shift (CLS) | 0.12 |
| Speed Index (SI) | 11.81 s |
| Time to Interactive (TTI) | 24.68 s |

Interpretation: accessibility, best practices and SEO audits all pass. Performance is the
weakest category — the app scores 0.30 (poor) driven by a slow LCP (18.9 s) and long TBT/TTI
on this local demo-mode production build. Likely contributors within the Phase 2I scope:
the sync/status surfaces and heavier initial JS; a full root-cause (render-blocking,
hydration cost) was not part of this phase's mandate and is recommended for a follow-up.

## 5. Residual items

- Lighthouse categories and metrics are measured (section 4); bundle analysis was not run.
- Cold-start and hitch metrics on a physical device were not measured.
- Re-check the session/history pagination against an account with > 500 sessions once
  live data exists.
- Re-run Lighthouse against the real (Supabase-configured) build before any production
  readiness claim; demo-mode results are recorded here as the executed evidence.
