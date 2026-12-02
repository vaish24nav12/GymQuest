# GymQuest — Phase 2J cross-device report

Date: 2026-12-02
Baseline commit: `b72c486`
Environment: live Supabase project + production build. “Device 1” and “Device 2” are
two independent browser contexts (separate cookie jars, separate LocalStorage and
IndexedDB), which is the browser equivalent of two devices. A third context acted as
the other account.

## 1. Verdict

| Data | Cross-device result |
| --- | --- |
| Authentication session | Re-established by signing in on the second device (expected) |
| Preferences (`sound`, `reduced motion`, `quiet hours`, privacy, notifications) | **Restored correctly** |
| Theme (`light` / `dark` / `system`) | **Broken** — live constraint rejects the app's values |
| Saved exercises | **Blocked** — table missing |
| Personal routines | **Blocked** — table missing |
| Exercise history | **Blocked** — table missing |
| Workout sessions with sets | **Blocked** — `sets` column missing |
| Cross-account bleed | **None observed** |

Cross-device restoration works where the schema exists. The product cannot yet claim
cross-device workout data.

## 2. Procedure

1. Device 1 signed in as test account A and wrote preferences through the app API:
   `POST /api/preferences` with `soundEnabled=false`, `reducedMotion=true`,
   `quietHours=false` → **200** `{"ok":true}`.
2. Device 1 read them back → **200**
   `{theme:"midnight", sound_enabled:false, reduced_motion:true, quiet_hours:false}`.
3. Device 2 (fresh context, mobile viewport) signed in as the same account A.
4. Device 2 read preferences → **200**, identical values.
5. Device 3 signed in as isolated account B and read preferences.

## 3. Results

| Read | Account | `theme` | `sound_enabled` | `reduced_motion` | `quiet_hours` |
| --- | --- | --- | --- | --- | --- |
| Device 1 | A | `midnight` | `false` | `true` | `false` |
| Device 2 | A | `midnight` | `false` | `true` | `false` |
| Device 3 | B | `midnight` | `true` | `false` | `true` |

A's writes appeared on a device that never made them. B's row kept independent
defaults, so the restoration is account-scoped and not a shared row.

## 4. Theme failure

The application writes `theme` values `light`, `dark` and `system`
(`src/app/api/preferences/route.ts` schema). The live `user_preferences` constraint
accepts only the legacy set. A live PATCH to `theme = 'dark'` returns:

```
400 23514  new row for relation "user_preferences" violates check constraint
           "user_preferences_theme_check"
```

The stored `midnight` value is the legacy value, which is why it appears on both
devices. Until `phase2i.sql` is applied, theme choice cannot be saved and will not
travel between devices.

## 5. Blocked cross-device paths

| Path | Live failure |
| --- | --- |
| Saved exercises | `GET/POST /api/saved-exercises` → **500** `public.saved_exercises` missing |
| Personal routines | `GET/POST /api/routines` → **500** `public.personal_routines` missing |
| Exercise history | `GET/POST /api/exercise-history` → **500** `public.exercise_history` missing |
| Workout sessions | `POST /api/workout-sessions` → **500** `column activity_sessions.sets does not exist` |

The client still queues these operations (see `PHASE_2J_OFFLINE_SYNC_REPORT.md`), but
they cannot be replayed successfully against the live database. On a second device the
corresponding lists remain empty, and the first device shows a failed sync rather than
silent data loss.

## 6. Conflict and merge behaviour (static + unit evidence)

`src/lib/sync-merge.ts` defines the merge rules and is covered by the unit suite
(`sync-merge.test.ts`). The live environment could not exercise them for the missing
tables. The rules that are testable today:

- Preferences: a queued local write wins over the server copy.
- Saved exercises: cloud is authoritative for ids with no queued toggle.
- Routines: merge by id, honour tombstones and pending writes.
- Sessions: union of sets by set id.
- History rows without a session are rebuilt into a session so analytics survive.

These are unit-verified, not live-verified. They must be re-tested after the schema is
applied.

## 7. Limitations

- “Cross-device” used two browser contexts on one host; it validates cookie/storage
  separation and server round-trips, not network latency or mobile backgrounding.
- The access token lifetime is 1 h; a refresh across devices was not exercised.
- No simultaneous-write conflict was produced live because the write endpoints are
  blocked.
