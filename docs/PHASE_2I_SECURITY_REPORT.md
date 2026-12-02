# GymQuest — Phase 2I security report

Date: 2026-12-01
Scope: the Phase 2I changes to the sync lifecycle (schema, APIs, queue, store, UI).

## 1. Authentication and authorisation

- Every data route resolves the caller with `supabase.auth.getUser()` on the SSR client;
  unauthenticated calls return `401 UNAUTHENTICATED`.
- Every read and write is filtered with `.eq("user_id", user.id)`. No route accepts a
  `user_id` (or any owner) from the request body or query string.
- `src/proxy.ts` continues to redirect unauthenticated requests away from app routes when
  Supabase is configured. Demo Mode (no env vars) makes no cloud calls at all.
- Routine update/delete paths check ownership before mutating (`NOT_FOUND` for a foreign
  id), rather than trusting the id alone.
- The client-side account scoping added in this phase is **not** a security boundary. It
  prevents accidental cross-account uploads from one browser profile; the server still
  decides ownership from the session cookie on every request.

## 2. Service-role usage

Reads and writes use the server-only admin client with a mandatory `.eq("user_id", …)`.
Consequences, restated from the audit:

- RLS is defence-in-depth on these paths, not the enforcement layer.
- The service key is read only in `src/lib/supabase/server.ts` and never reaches the
  browser bundle.
- Each new query in this phase keeps the ownership filter; the idempotency lookups are
  `(user_id, client_id)` and the routine lookups add `(id, user_id)`.

A future milestone should move user-facing reads/writes onto the user-scoped client and
leave the service role for system jobs.

## 3. Data isolation and the queue

- `processQueue` executes only operations whose `userId` equals the active account.
- Operations for another account are left parked with their attempt counters untouched.
- Legacy/ownerless rows are quarantined as `anonymous` and never executed.
- Sign-out no longer deletes the queue (`clearQueue` is no longer called); it clears
  account-specific UI state only.
- A placeholder identity (`demo-user`) blocks draining instead of posting under a shared
  id.
- Storage is browser-local (IndexedDB, localStorage fallback) and scoped to the origin;
  nothing is sent anywhere except the first-party API with the session cookie.

This closes the audit defects 3.6–3.8 and 3.10. It is verified by unit tests
(account filtering, anonymous quarantine, sign-out preservation) and by the Playwright
lifecycle specs (see the test report).

## 4. Input validation

- Zod schemas validate every POST body. Sets are bounded (`≤ 500` per session), reps,
  weight, rest, note and ids have explicit ranges; routine exercises are capped.
- Client-provided timestamps must be ISO datetimes; `duration_seconds` is clamped to the
  database constraint (0–10800).
- Pagination is clamped (`1 ≤ limit ≤ 500`, `offset ≥ 0`), and the client fetch helper
  caps itself at 10 pages to avoid unbounded loops.
- Routine soft delete requires an `id` or `clientId` and is always scoped to the caller.

## 5. Idempotency and duplicate handling

`unique(user_id, client_id)` partial indexes plus per-route lookups make retries safe.
This is a data-integrity control; it also removes a duplicate-row amplification vector
where a retried request could multiply stored history.

## 6. Secrets

- No credentials, tokens, private keys or `.env.local` files are tracked or staged.
- A grep for `service_role`, `sk_live`, `sk_test`, JWT prefixes and `SUPABASE_SERVICE`
  finds only environment-variable names, documentation and SQL role grants — no values.
- `pnpm audit` reports **no known vulnerabilities** at the time of writing.

## 7. Residual risks

| Risk | Severity | Note |
| --- | --- | --- |
| Service-role queries rely on the ownership filter | Medium | Reviewed here; needs a permanent lint/test guard |
| No rate limiting on sync POSTs | Low | Backoff on the client, but the server does not throttle |
| Client-supplied `updated_at` decides routine conflicts | Low | A skewed clock can win; data is not lost across devices, but the older edit is not retained |
| Queue contents are readable in the browser profile | Low | Same-origin storage; no secrets are stored, only exercise/session data |
| Live RLS and live multi-account tests | Blocked | No Supabase URL/key/service-role key exists in this environment; not claimed as passed |
| Playwright/axe/Lighthouse execution | Executed | Playwright 36/36, axe 6/6 per project, Lighthouse exit 0 — exact results in the test/accessibility/performance reports |

## 8. Verdict

No new credential exposure, no RLS weakening, no client-supplied ownership. The
cross-account upload defect is fixed in code and covered by tests. Live database
verification remains blocked by the missing Supabase project, so this phase cannot be
marked `READY FOR PRODUCTION` on live security evidence alone.
