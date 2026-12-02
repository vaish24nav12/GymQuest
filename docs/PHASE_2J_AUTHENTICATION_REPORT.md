# GymQuest — Phase 2J authentication report

Date: 2026-12-02
Baseline commit: `b72c486`
Environment: production build (`pnpm build && pnpm start`) with the live `.env.local`,
served at `http://localhost:3000`. Browser: headless Chromium via Playwright.

## 1. Verdict

| Flow | Result |
| --- | --- |
| Email/password sign-in with a valid account | **Works** — session cookie is issued and accepted |
| Session survives a full page reload | **Works** |
| Sign-out | **Works** — cookie cleared, store reset, protected routes redirect |
| Wrong password / unknown email | **Rejected** with the same generic message |
| Sign-up | Implemented; requires email confirmation. **Not completed live** |
| Password reset | **Incomplete** — the email link target ignores the reset parameter and there is no “set new password” step |
| Post-sign-in redirect | **Defect** — lands back on `/auth?next=%2F` after a successful login |

The authentication core is sound. Two user-facing defects and one security hardening
gap prevent calling the flow production-ready.

## 2. Sign-in

Test account: isolated, admin-confirmed identity A (see `PHASE_2J_RLS_REPORT.md`).

Observed timeline after pressing **Sign in**:

| Time | URL | Auth cookie |
| --- | --- | --- |
| 0 ms (click) | `/auth` | absent |
| 579 ms | `/auth` | absent |
| 859 ms | `/auth` | absent |
| 1131 ms | **`/auth?next=%2F`** | present (`sb-<ref>-auth-token`) |
| 2.6 s | `/auth?next=%2F` | present |
| after an explicit `goto("/")` | `/` | present |

**Defect A1 — post-sign-in redirect race (reproduced 3/3).**
`handleSignIn` calls `router.push("/")` immediately after
`signInWithPassword` resolves (`src/app/auth/page.tsx`). The middleware
(`src/proxy.ts`) runs before the `@supabase/ssr` cookie is present on the navigation
request, sees no user, and redirects to `/auth?next=%2F`. The session itself is valid:
the cookie exists immediately afterwards, and an explicit navigation to `/` succeeds.

Impact: a successful login looks like a failure; the user is returned to the sign-in
form and must navigate again. This is a **high** severity UX defect, not a data
security issue.

Suggested fix (not applied in this audit): navigate with a full document load
(`window.location.assign("/")`) after sign-in, or `await` a cookie-visible tick /
`router.refresh()` before pushing, or have the proxy allow the first post-login
navigation when a session cookie is present.

## 3. Session persistence

- After the explicit navigation, `GET /settings` returns 200 and the app renders the
  signed-in user.
- A full reload of `/settings` keeps the session; the cookie is still accepted by the
  proxy.
- The persisted Zustand state is updated to the real user id
  (`<A-id>`) and username (`Phase2J A`); the placeholder `demo-user` identity is
  replaced once the app-shell `getUser()` effect resolves.
- Between sign-in and that resolution the persisted `user.id` is still `demo-user`.
  The sync layer explicitly refuses to flush under `demo-user`
  (`store.ts` `flushQueue` sets `blocked: identity_unresolved`), so no data is written
  under the placeholder identity.

**Observation A2 — first-paint identity.** A probe that inspected `/settings` 1.5 s
after the post-login navigation saw the demo/sign-in surface (“Demo Mode · local data”,
“Sign in”), while the same page at 2.0 s showed `PHASE2J A`. This is the app-shell
bootstrap resolving asynchronously. It is a flash of the wrong account state, not a
leak: the persisted user id is only updated after `getUser()` returns.

## 4. Sign-out

Path: `/settings` → **Account** tab → **Sign out** → confirm.

| Check | Result |
| --- | --- |
| Sign-out control present | Yes (one button; confirm dialog) |
| Auth cookie after confirm | **cleared** (`sb-<ref>-auth-token` absent) |
| Redirect | `/auth?next=%2Fsettings` on the next protected request |
| Persisted store | `isDemo: true`, `isAuthenticated: false`, `user.id: "demo-user"`, `user.username: "Trainee"` |
| IndexedDB queue | `gymquest-sync` retained (account-scoped, by design) |
| LocalStorage | `gymquest-demo-v1` retained, reset to demo state |

Sign-out is complete from the user's perspective. The durable sync queue is
deliberately parked rather than destroyed; operations are tagged with the account id
and `processQueue` only executes operations whose `userId` matches the current user.

## 5. Account switch in one browser

After A signed out, B signed in in the same context:

- B's API calls return B's own preferences (independent defaults:
  `sound_enabled=true`, `reduced_motion=false`, `quiet_hours=true`).
- B's page does not contain A's username.
- The local store was reset at sign-out, so A's in-memory sessions/plans are gone
  before B signs in.

## 6. Negative and edge cases

| Case | Result |
| --- | --- |
| Wrong password | `400 invalid_credentials`, “Invalid login credentials” |
| Unknown email | `400 invalid_credentials`, identical message |
| Malformed email | `400 invalid_credentials`, identical message |
| Anonymous `/api/preferences` | `307` to `/auth?next=%2Fapi%2Fpreferences` (see §7) |
| Anonymous `/api/workout-sessions` | `307` to `/auth?next=%2Fapi%2Fworkout-sessions` |
| JWT | `role=authenticated`, `aud=authenticated`, `sub` = user id, 3600 s |

No user enumeration through the password grant.

## 7. API boundary semantics

The proxy protects every path except `/auth`, `/api/health`, `/manifest.webmanifest`,
`/offline` and `/api/exercises/*`. Consequently an unauthenticated call to any other
API route receives a **307 redirect to the auth page**, not a `401 JSON` response.
Fetch clients that follow redirects receive `200 text/html` (the auth page).

This is not a data leak — the route handlers also check `getUser()` and return 401 —
but it is a poor API contract. Machine clients should get `401` with a JSON body.
Suggested fix: exclude `/api/*` from the redirect in `src/proxy.ts` and let the route
handlers answer with 401.

## 8. Sign-up and password reset

- **Sign-up** (`signUp` with `data.username`): implemented; the live project has
  email confirmation enabled, and the UI tells the user to confirm by email. A live
  end-to-end signup was **not** completed because it requires a real inbox; the test
  identities were admin-confirmed instead.
- **Password reset**: `resetPasswordForEmail` sends a link to
  `/auth?mode=reset`. The auth page **never reads `mode` from the URL and has no
  `updateUser({ password })` step** (`src/app/auth/page.tsx`). A user following the
  recovery link sees the normal sign-in form and cannot set a new password.
  **Defect A3 — password recovery is incomplete.**
  No reset email was sent during this audit.

## 9. Cookie and transport notes

- The Supabase auth cookie is readable from `document.cookie` (not `HttpOnly`). This
  is the normal `@supabase/ssr` browser-client design, but it means an XSS can read the
  session. The app sets **no Content-Security-Policy** and no `X-Frame-Options` /
  `frame-ancestors` header (`next.config.ts` only sets headers for `/sw.js`).
  Recommend a CSP and clickjacking protection before production.
- `NEXT_PUBLIC_APP_URL` is `http://localhost:3000` in the live env. Auth emails and
  redirects built from it will point at localhost in production unless changed.

## 10. Not executed

- Live self-service signup with email confirmation.
- Password recovery email delivery and the (missing) new-password step.
- Token refresh after the 1 h access-token lifetime.
- MFA, OAuth providers, magic links — not present in the product.
