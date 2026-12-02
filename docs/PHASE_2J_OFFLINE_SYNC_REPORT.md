# GymQuest — Phase 2J offline and sync report

Date: 2026-12-02
Baseline commit: `b72c486`
Environment: live Supabase project + production build, headless Chromium. Offline was
simulated with the browser context's network emulation (`navigator.onLine === false`),
which is the same signal the app's queue uses.

## 1. Verdict

| Capability | Result |
| --- | --- |
| Detect offline and stop uploading | **Works** |
| Queue an offline write with the owning account id | **Works** |
| Optimistic local update | **Works** |
| Persist the queue across reloads | **Works** (IndexedDB `gymquest-sync` / `operations`) |
| Retry on reconnect and on focus, with backoff | **Works** |
| Replay against the live database | **Fails** — endpoints return `http_500` because tables/columns are missing |
| Cold start / reload while offline | **Fails** — no service worker is registered |
| Cloud hydration after an interrupted run | **Deadlocks permanently** |

The queue mechanics are sound. The live environment cannot complete a sync, and the
offline shell the product advertises does not exist at runtime.

## 2. Offline write — observed

Procedure: sign in as isolated account A, open `/exercises/goblet-squat`, go offline,
press **Save exercise**.

| Snapshot | Queue | Persisted sync |
| --- | --- | --- |
| Online, settled | empty | `status:"success"`, `pending:0` |
| Offline, after press | `[{type:"save-exercise", userId:"<A>", attempts:0}]` | `status:"offline"`, `pending:1`, `saved:["goblet-squat"]` |
| Back online, +6 s | `[{…, attempts:1, lastError:"http_500"}]` | `status:"idle"`, `pending:1`, `lastError:"http_500"` |
| Focus drain, +4 s | `[{…, attempts:2, lastError:"http_500"}]` | `status:"idle"`, `pending:1` |

- The operation carries A's real user id, not `demo-user`.
- The local UI reflects the change immediately (optimistic).
- The retry uses backoff (`nextAttemptAt`) and is bounded by `MAX_ATTEMPTS`.
- The failure is recorded as `http_500`, which is the missing `saved_exercises` table.

## 3. Retry and account scoping (code + unit evidence)

- `processQueue` returns `status:"offline"` without attempting when
  `navigator.onLine` is false.
- It partitions the queue by `op.userId === userId`; other accounts' operations stay
  untouched.
- `flushQueue` refuses to run under `demo-user` and reports
  `blocked: identity_unresolved`.
- `window.addEventListener("online" | "focus", drain)` triggers a flush; a 2 s timer
  also refreshes counters and flushes on load.
- These behaviours are covered by `src/lib/offline-sync.test.ts` and
  `src/lib/sync-merge.test.ts` in the unit suite.

## 4. Offline cold start — defect O1

The product ships `public/sw.js` and a `PwaRegister` component, and the UI promises an
“offline-ready experience”. In the live build **no service worker is registered**:

```
navigator.serviceWorker.getRegistrations()  -> []
caches.keys()                               -> []
```

after loading `/auth`, signing in, and visiting `/`, `/workouts` and
`/exercises/goblet-squat`. A reload while offline fails:

```
page.reload() -> net::ERR_INTERNET_DISCONNECTED
page.goto("/offline") -> net::ERR_INTERNET_DISCONNECTED
```

**Root cause (static):** `src/components/pwa-register.tsx` registers the worker inside
`useEffect` with `window.addEventListener("load", …)`. React hydration runs after the
`load` event has already fired, so the callback is never invoked. Registration must
happen immediately in the effect (or on `navigator.serviceWorker.ready`), not behind a
`load` listener attached late.

A second issue would bite once registration is fixed: `public/sw.js` precaches `/`,
and `/` returns `307` to `/auth` for a signed-out visitor. `cache.addAll` rejects on a
non-2xx response, so the install step would fail for logged-out users. Precache a
static shell (`/offline.html`) instead of `/`.

Also, `/offline` is listed as a public path in `src/proxy.ts`, but there is no
`src/app/offline` route — only `public/offline.html`. `/offline` currently 404s.

## 5. Hydration deadlock — defect O2 (high)

`src/lib/store.ts` persists the whole `sync` object, including `hydrating`, and
`hydrateFromCloud` starts with:

```ts
if (get().sync.hydrating) return;
```

If a page is unloaded or navigated during hydration, `hydrating: true` is persisted.
On every subsequent load the guard returns immediately, so hydration never runs again,
`hydratedFor` stays `null`, and the Settings → Account → Cloud sync card shows
**“Restoring from cloud…”** indefinitely.

Reproduced by persisting `sync.hydrating = true` and reloading:

| After reload | `hydrating` | `hydratedFor` | Settings label |
| --- | --- | --- | --- |
| 5 s | `true` | `null` | “Restoring from cloud…” |
| 10 s | `true` | `null` | “Restoring from cloud…” |
| 20 s | `true` | `null` | “Restoring from cloud…” |

The manual **Restore from cloud** button cannot recover: it calls
`hydrateFromCloud({ force: true })`, but the `hydrating` guard is checked **before**
`force`, so it also returns immediately. The only recovery is clearing site data.

Two fixes are needed: do not persist transient flags (`hydrating`) — add it to
`partialize` exclusions — and let `force: true` bypass the `hydrating` guard (or reset
the flag on app start).

## 6. Hydration retries on every load

Because three endpoints fail, `hydratedFor` is only set when `errors.length === 0`
(`store.ts`). With `saved_exercises`, `routines` and `exercise_history` missing, every
full load re-runs hydration and records:

```
lastError: "saved_exercises:http_500, routines:http_500, exercise_history:http_500"
```

That is correct failure reporting, but combined with defect O2 it means the app can
become permanently stuck if a load is interrupted. After the schema is applied, this
should resolve; a `hydratedFor` that records partial success with a retry timer would
be more robust.

## 7. Live replay failures

| Operation | Endpoint | Live result |
| --- | --- | --- |
| Save exercise | `POST /api/saved-exercises` | `500` table missing |
| Preference | `POST /api/preferences` | `200` (works) except `theme` → `500` constraint |
| Routine | `POST /api/routines` | `500` table missing |
| Workout session | `POST /api/workout-sessions` | `500` `column activity_sessions.sets does not exist` |
| Exercise history | `POST /api/exercise-history` | `500` table missing |

No silent data loss was observed: failed operations remain in IndexedDB with
`attempts` and `lastError`, and the UI can show the pending count.

## 8. Not executed

- A real device sleep / network handover (only browser offline emulation).
- Replay of a queue larger than a few operations.
- Multi-tab simultaneous drains (the queue is not locked across tabs).
- Offline cold start after the service worker is fixed.
