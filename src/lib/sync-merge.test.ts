import { describe, expect, it } from "vitest";
import {
  EMPTY_PENDING,
  mergePreferences,
  mergeRoutines,
  mergeSavedExercises,
  mergeSessions,
  pendingKeysFromQueue,
  sessionFromRow,
  sessionsFromHistory,
  type PendingKeys,
  type ServerHistoryRow,
  type ServerRoutineRow,
  type ServerSessionRow,
} from "./sync-merge";
import type { SyncOperation } from "./offline-sync";
import type { WorkoutPlan, WorkoutSession } from "./workouts";
import type { UserPreferences } from "./types";

const pending = (overrides: Partial<PendingKeys> = {}): PendingKeys => ({
  sessions: new Set(),
  history: new Set(),
  saved: new Set(),
  routines: new Set(),
  preferences: false,
  ...overrides,
});

const session = (id: string, sets = 2, startedAt = "2026-11-01T10:00:00.000Z"): WorkoutSession => ({
  id,
  startedAt,
  endedAt: startedAt,
  sets: Array.from({ length: sets }, (_, index) => ({
    id: `${id}-set-${index}`,
    exerciseId: "goblet-squat",
    exerciseName: "Goblet Squat",
    setNumber: index + 1,
    reps: 8,
    weight: 20,
    restSeconds: 90,
    completedAt: startedAt,
  })),
});

const row = (overrides: Partial<ServerSessionRow> = {}): ServerSessionRow => ({
  id: "server-1",
  client_id: "live-1",
  title: "Workout",
  started_at: "2026-11-01T10:00:00.000Z",
  ended_at: "2026-11-01T10:30:00.000Z",
  sets: [
    { id: "s1", exerciseId: "goblet-squat", exerciseName: "Goblet Squat", setNumber: 1, reps: 8, weight: 20, restSeconds: 90, completedAt: "2026-11-01T10:05:00.000Z" },
    { id: "s2", exerciseId: "goblet-squat", exerciseName: "Goblet Squat", setNumber: 2, reps: 8, weight: 22.5, restSeconds: 90, completedAt: "2026-11-01T10:10:00.000Z" },
  ],
  updated_at: "2026-11-01T10:10:01.000Z",
  ...overrides,
});

const preference = (overrides: Partial<UserPreferences> = {}): UserPreferences => ({
  soundEnabled: true,
  reducedMotion: false,
  quietHours: true,
  notifications: { quests: true, achievements: true, community: true, friends: true, summary: false },
  privacy: {
    publicProfile: false,
    showActivity: false,
    showAchievements: true,
    allowFriendRequests: true,
    locationSharing: false,
    restrictedMode: false,
  },
  accessibilityNeeds: [],
  theme: "system",
  ...overrides,
});

describe("sessionFromRow", () => {
  it("prefers the stable client id and maps sets", () => {
    const mapped = sessionFromRow(row());
    expect(mapped.id).toBe("live-1");
    expect(mapped.sets).toHaveLength(2);
    expect(mapped.sets[1].weight).toBe(22.5);
    expect(mapped.updatedAt).toBe("2026-11-01T10:10:01.000Z");
  });

  it("falls back to the server id and tolerates missing sets", () => {
    const mapped = sessionFromRow(row({ client_id: null, sets: null }));
    expect(mapped.id).toBe("server-1");
    expect(mapped.sets).toEqual([]);
  });

  it("drops malformed set rows instead of throwing", () => {
    const mapped = sessionFromRow(row({ sets: [null, "nope", { exerciseId: "row", reps: 10, weight: 30 }] }));
    expect(mapped.sets).toHaveLength(1);
    expect(mapped.sets[0].exerciseId).toBe("row");
  });
});

describe("mergeSessions", () => {
  it("adds cloud sessions and preserves local-only sessions", () => {
    const local = [session("local-only", 1)];
    const result = mergeSessions(local, [sessionFromRow(row())], pending());
    expect(result.added).toBe(1);
    expect(result.items.map((s) => s.id).sort()).toEqual(["live-1", "local-only"]);
  });

  it("unions sets for the same session without duplicating them", () => {
    const local = [session("live-1", 1)];
    // Give the local set the same id the server uses, as a retried write would.
    local[0].sets[0].id = "s1";
    local[0].sets[0].weight = 18;
    const first = mergeSessions(local, [sessionFromRow(row())], pending());
    const second = mergeSessions(first.items, [sessionFromRow(row())], pending());
    expect(second.items[0].sets).toHaveLength(2);
    expect(second.items[0].sets.map((s) => s.id)).toEqual(["s1", "s2"]);
    // Server values win on a set-id clash.
    expect(second.items[0].sets[0].weight).toBe(20);
  });

  it("is idempotent across repeated hydration", () => {
    const cloud = [sessionFromRow(row()), sessionFromRow(row({ id: "server-2", client_id: "live-2" }))];
    const first = mergeSessions([], cloud, pending());
    const second = mergeSessions(first.items, cloud, pending());
    expect(second.items).toHaveLength(2);
    expect(second.items).toEqual(first.items);
  });

  it("never overwrites a session with a pending operation", () => {
    const local = [session("live-1", 1)];
    const result = mergeSessions(local, [sessionFromRow(row())], pending({ sessions: new Set(["live-1"]) }));
    expect(result.skipped).toBe(1);
    expect(result.items[0].sets).toHaveLength(1);
  });

  it("keeps the newest session first", () => {
    const older = session("live-1", 1, "2026-10-01T10:00:00.000Z");
    const newer = session("live-2", 1, "2026-11-20T10:00:00.000Z");
    const result = mergeSessions([older], [newer], pending());
    expect(result.items[0].id).toBe("live-2");
  });
});

describe("sessionsFromHistory", () => {
  const historyRow = (id: string, overrides: Partial<ServerHistoryRow> = {}): ServerHistoryRow => ({
    id,
    client_id: `set-${id}`,
    session_id: "s-1",
    exercise_id: "goblet-squat",
    reps: 8,
    weight: 20,
    unit: "kg",
    performed_at: `2026-11-01T10:0${id}:00.000Z`,
    ...overrides,
  });

  it("groups rows by session and orders sets chronologically", () => {
    const rebuilt = sessionsFromHistory([historyRow("2"), historyRow("1")], new Set());
    expect(rebuilt).toHaveLength(1);
    expect(rebuilt[0].id).toBe("s-1");
    expect(rebuilt[0].sets.map((s) => s.id)).toEqual(["set-1", "set-2"]);
    expect(rebuilt[0].sets[0].completedAt < rebuilt[0].sets[1].completedAt).toBe(true);
  });

  it("skips sessions that already exist", () => {
    expect(sessionsFromHistory([historyRow("1")], new Set(["s-1"]))).toEqual([]);
  });

  it("uses the exercise name resolver when one is supplied", () => {
    const rebuilt = sessionsFromHistory([historyRow("1")], new Set(), (id) => (id === "goblet-squat" ? "Goblet Squat" : undefined));
    expect(rebuilt[0].sets[0].exerciseName).toBe("Goblet Squat");
  });

  it("handles an empty history", () => {
    expect(sessionsFromHistory([], new Set())).toEqual([]);
  });
});

describe("mergeSavedExercises", () => {
  it("adopts the cloud set when nothing is pending", () => {
    expect(mergeSavedExercises(["a", "b"], ["b", "c"], pending())).toEqual(["b", "c"]);
  });

  it("keeps a pending toggle ahead of the cloud", () => {
    expect(mergeSavedExercises(["a"], ["b"], pending({ saved: new Set(["a"]) }))).toEqual(["a", "b"]);
  });
});

describe("mergePreferences", () => {
  it("keeps local preferences when a write is queued", () => {
    const local = preference({ theme: "dark" });
    expect(mergePreferences(local, { theme: "light" }, pending({ preferences: true }))).toBe(local);
  });

  it("keeps local preferences when the cloud has none", () => {
    const local = preference({ theme: "dark" });
    expect(mergePreferences(local, null, pending())).toBe(local);
  });

  it("adopts cloud values field by field", () => {
    const merged = mergePreferences(preference(), {
      theme: "light",
      sound_enabled: false,
      reduced_motion: true,
      quiet_hours: false,
      privacy: { showActivity: true },
    }, pending());
    expect(merged.theme).toBe("light");
    expect(merged.soundEnabled).toBe(false);
    expect(merged.reducedMotion).toBe(true);
    expect(merged.quietHours).toBe(false);
    expect(merged.privacy.showActivity).toBe(true);
    expect(merged.privacy.publicProfile).toBe(false);
  });

  it("ignores an unknown stored theme", () => {
    const merged = mergePreferences(preference({ theme: "dark" }), { theme: "neon" }, pending());
    expect(merged.theme).toBe("dark");
  });
});

describe("mergeRoutines", () => {
  const localPlan = (id: string, createdAt = "2026-11-01T00:00:00.000Z"): WorkoutPlan => ({
    id,
    name: `Plan ${id}`,
    goal: "strength",
    days: [],
    custom: true,
    createdAt,
    updatedAt: createdAt,
  });

  const routineRow = (overrides: Partial<ServerRoutineRow> = {}): ServerRoutineRow => ({
    id: "server-1",
    client_id: "plan-1",
    name: "Cloud plan",
    description: "muscle",
    exercises: [{ name: "Upper", exercises: [] }],
    created_at: "2026-11-01T00:00:00.000Z",
    updated_at: "2026-11-02T00:00:00.000Z",
    ...overrides,
  });

  it("adds a cloud routine", () => {
    const result = mergeRoutines([], [routineRow()], pending(), new Set());
    expect(result.added).toBe(1);
    expect(result.items[0].id).toBe("plan-1");
    expect(result.items[0].goal).toBe("muscle");
  });

  it("keeps local-only routines such as the prebuilt plans", () => {
    const result = mergeRoutines([localPlan("prebuilt")], [routineRow()], pending(), new Set());
    expect(result.items.map((p) => p.id).sort()).toEqual(["plan-1", "prebuilt"]);
  });

  it("takes a newer cloud revision", () => {
    const local = localPlan("plan-1", "2026-10-01T00:00:00.000Z");
    const result = mergeRoutines([local], [routineRow()], pending(), new Set());
    expect(result.updated).toBe(1);
    expect(result.items[0].name).toBe("Cloud plan");
  });

  it("keeps a newer local revision", () => {
    const local = localPlan("plan-1", "2026-12-01T00:00:00.000Z");
    const result = mergeRoutines([local], [routineRow()], pending(), new Set());
    expect(result.skipped).toBe(1);
    expect(result.items[0].name).toBe("Plan plan-1");
  });

  it("never overwrites a routine with a pending write", () => {
    const local = localPlan("plan-1");
    const result = mergeRoutines([local], [routineRow()], pending({ routines: new Set(["plan-1"]) }), new Set());
    expect(result.items[0].name).toBe("Plan plan-1");
  });

  it("removes a routine that the cloud tombstoned", () => {
    const result = mergeRoutines([localPlan("plan-1")], [routineRow({ deleted_at: "2026-11-03T00:00:00.000Z" })], pending(), new Set());
    expect(result.items).toEqual([]);
  });

  it("does not resurrect a locally tombstoned routine", () => {
    const result = mergeRoutines([], [routineRow()], pending(), new Set(["plan-1"]));
    expect(result.items).toEqual([]);
  });

  it("does not delete a routine that still has a pending local write", () => {
    const result = mergeRoutines(
      [localPlan("plan-1")],
      [routineRow({ deleted_at: "2026-11-03T00:00:00.000Z" })],
      pending({ routines: new Set(["plan-1"]) }),
      new Set(),
    );
    expect(result.items).toHaveLength(1);
  });

  it("is idempotent across repeated hydration", () => {
    const first = mergeRoutines([], [routineRow()], pending(), new Set());
    const second = mergeRoutines(first.items, [routineRow()], pending(), new Set());
    expect(second.items).toHaveLength(1);
    expect(second.added).toBe(0);
  });
});

describe("pendingKeysFromQueue", () => {
  const op = (type: SyncOperation["type"], payload?: Record<string, unknown>, userId = "user-a"): SyncOperation => ({
    id: `${type}-${Math.random()}`,
    type,
    payload,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  });

  it("collects every record touched by queued operations", () => {
    const keys = pendingKeysFromQueue([
      op("save-workout-session", { clientId: "live-1" }),
      op("save-exercise-history", { clientId: "set-1" }),
      op("save-routine", { clientId: "plan-1" }),
      op("save-preference", { theme: "dark" }),
      { ...op("save-exercise"), exerciseId: "ex-1" },
    ]);
    expect(keys.sessions.has("live-1")).toBe(true);
    expect(keys.history.has("set-1")).toBe(true);
    expect(keys.routines.has("plan-1")).toBe(true);
    expect(keys.saved.has("ex-1")).toBe(true);
    expect(keys.preferences).toBe(true);
  });

  it("only counts the active account", () => {
    const keys = pendingKeysFromQueue([op("save-workout-session", { clientId: "live-1" }, "user-b")], "user-a");
    expect(keys.sessions.size).toBe(0);
  });

  it("returns empty sets for an empty queue", () => {
    expect(pendingKeysFromQueue([])).toEqual(EMPTY_PENDING);
  });
});
