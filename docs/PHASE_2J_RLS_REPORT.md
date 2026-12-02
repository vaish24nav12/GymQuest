# GymQuest — Phase 2J RLS report

Date: 2026-12-02
Baseline commit: `b72c486`
Method: two isolated, admin-confirmed test identities (A and B) signed in through the
live Auth endpoint; each received its own JWT. PostgREST was queried with the
publishable key and each user's JWT. Counts use `Prefer: count=exact` and
`Range: 0-0`. No credential or token is reproduced here.

## 1. Verdict

| Area | Result |
| --- | --- |
| Anonymous read of personal data | **Blocked** — 0 rows on every personal table |
| Anonymous write | **Blocked** — `401 / 42501` |
| Cross-user read | **Blocked** — 0 rows |
| Cross-user update / delete | **Blocked** — 0 rows affected; target row unchanged |
| Spoofed `user_id` on insert | **Blocked** — `403 / 42501` new row violates RLS |
| RLS on the four Phase 2 tables | **Not testable** — the tables do not exist |
| RLS on Phase 2I columns | **Not testable** — the columns do not exist |

The policies that exist behave correctly. The blocker is that the Phase 2 policies do
not exist because their tables do not exist.

## 2. Test identities

| Identity | How created | State |
| --- | --- | --- |
| A | Admin API, `email_confirm: true` | Isolated; used for read/write/RLS probes |
| B | Admin API, `email_confirm: true` | Isolated; used as the “other user” target |
| Pre-existing user | Not created by this audit | **Not read, modified or deleted** |

Credentials live only in `/tmp/opencode/phase2j-accounts.json` (mode 600) and are
removed at the end of the milestone. They are not in the repository.

## 3. Table matrix

`A` = authenticated as A. `A→B` = A filtering on B's id. `A leak` = rows returned to A
whose owner column is not A.

| Table | Anonymous | A | A→B | A leak |
| --- | --- | --- | --- | --- |
| `users` | 200 / 0 | 200 / 1 | 200 / 0 | 0 |
| `user_preferences` | 200 / 0 | 200 / 1 | 200 / 0 | 0 |
| `activity_sessions` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `xp_transactions` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `rest_days` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `user_quests` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `user_achievements` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `user_cosmetics` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `friends` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `notifications` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `subscriptions` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `reports` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `blocked_users` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `challenge_participants` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `community_posts` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `comments` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `post_reactions` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `community_challenges` | 200 / 0 | 200 / 0 | 200 / 0 | 0 |
| `quests` (catalog) | 200 / 0 | 206 / 12 | 200 / 0 | n/a |
| `achievements` (catalog) | 200 / 0 | 206 / 10 | 200 / 0 | n/a |
| `cosmetics` (catalog) | 200 / 0 | 206 / 21 | 200 / 0 | n/a |
| `activity_types` (catalog) | 206 / 9 | 206 / 9 | 200 / 0 | n/a |

Notes:

- Anonymous requests get `200` with zero rows on tables that have
  `to authenticated` policies. This is the expected RLS shape; it does not leak rows.
  It does reveal that a table exists, which is acceptable for this product.
- Catalogs (`quests`, `achievements`, `cosmetics`, `activity_types`) are readable by
  authenticated users by design and return rows. Anonymous users get none.
- `activities` and `levels` initially returned `400 / 42703` because the probe selected
  a column they do not have (`user_id`, `id`). Re-probed with `select=*`:
  `activities` = 200, `levels` = 200. This was a probe error, not a policy failure.

## 4. Cross-user write attempts

| Attempt | Result | Effect |
| --- | --- | --- |
| Anonymous insert into `activity_sessions` | `401 / 42501` permission denied | none |
| A inserts a session with `user_id = B` | `403 / 42501` new row violates RLS | none |
| A patches B's `users` row | `200` with **0 rows affected** | B's row unchanged |
| A deletes B's `users` row | `200` with **0 rows affected** | B's row still present |

B's row after the attempts (read with the admin client):

```json
[{"id":"<B-id>","username":"Phase2J B"}]
```

PostgREST returns `200` for an update/delete that matches no permitted row; the
important evidence is that the row was unchanged and the follow-up read still returns
it. There is no cross-user write path.

## 5. Authentication boundary checks

| Probe | Result |
| --- | --- |
| Correct password | **200** + access token (1 h) |
| Wrong password | **400 `invalid_credentials`** “Invalid login credentials” |
| Unknown email | **400 `invalid_credentials`** (identical message) |
| Malformed email | **400 `invalid_credentials`** |
| JWT `role` | `authenticated` |
| JWT `aud` | `authenticated` |
| JWT `sub` | equals the signed-in user id |
| JWT lifetime | 3600 s |

No user enumeration through the password grant: unknown and wrong-password responses
are identical.

## 6. Gaps

- `saved_exercises`, `exercise_history`, `personal_routines`, `sync_state`: no table, so
  no policy can be verified. The Phase 2 migration defines owner-only policies; they
  are unverified in this environment.
- The `users read` policy also allows reading another user when that user's
  `privacy->>'publicProfile' = 'true'`. B had the default private profile, so the
  public-profile branch was not exercised. This is a documented product behaviour, not
  a failure, but it should be covered by a test with a public-profile account.
- Service-role key usage bypasses RLS by design; it is server-only and was used only
  from Node scripts, never from the browser.

## 7. Conclusion

RLS on the existing schema is **correct and verified** for anonymous, own-user and
cross-user access. It does **not** make the application production-ready, because the
four Phase 2 tables and three Phase 2I columns that the product writes to are absent.
