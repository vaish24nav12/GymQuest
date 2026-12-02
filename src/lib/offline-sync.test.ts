import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  ANONYMOUS_USER,
  backoffDelay,
  createExerciseHistoryOperation,
  createOperation,
  createWorkoutSessionOperation,
  dedupeQueue,
  executeOperation,
  loadQueue,
  normalizeQueue,
  operationsForUser,
  processQueue,
  queueStats,
  retryFailedOperations,
  saveQueue,
  MAX_ATTEMPTS,
  type SyncOperation,
} from "./offline-sync";

// Mock localStorage for node environment.
const store: Record<string, string> = {};
const localStorageMock = {
  getItem: (k: string) => (k in store ? store[k] : null),
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
  clear: () => { for (const k in store) delete store[k]; },
  key: (i: number) => Object.keys(store)[i] ?? null,
  get length() { return Object.keys(store).length; },
};
Object.defineProperty(globalThis, "localStorage", { value: localStorageMock, writable: true });
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, writable: true, configurable: true });

beforeEach(() => {
  localStorage.clear();
});

const saved = (id: string, state: boolean, userId = "user-a", createdAt = Date.now()): SyncOperation => ({
  ...createOperation(id, state, userId),
  createdAt,
});

describe("offline-sync operations", () => {
  it("createOperation carries the owning account", () => {
    const op = createOperation("ex-1", true, "user-a");
    expect(op.type).toBe("save-exercise");
    expect(op.exerciseId).toBe("ex-1");
    expect(op.saved).toBe(true);
    expect(op.userId).toBe("user-a");
    expect(op.attempts).toBe(0);
    expect(typeof op.id).toBe("string");
  });

  it("keeps sessions and history operations scoped to their owner", () => {
    const session = createWorkoutSessionOperation({ clientId: "live-1" }, "user-a");
    const history = createExerciseHistoryOperation({ clientId: "set-1" }, "user-a");
    expect(session.type).toBe("save-workout-session");
    expect(history.type).toBe("save-exercise-history");
    expect(session.userId).toBe("user-a");
    expect(history.userId).toBe("user-a");
  });

  it("normalizeQueue quarantines rows with no owner instead of dropping them", () => {
    const normalized = normalizeQueue([
      { id: "1", type: "save-exercise", exerciseId: "ex-1", createdAt: 1 },
      { nonsense: true },
    ]);
    expect(normalized).toHaveLength(1);
    expect(normalized[0].userId).toBe(ANONYMOUS_USER);
    expect(normalized[0].attempts).toBe(0);
  });
});

describe("dedupeQueue", () => {
  it("keeps the latest toggle per exercise and account", () => {
    const a = saved("ex-1", true, "user-a", 100);
    const b = saved("ex-1", false, "user-a", 200);
    const result = dedupeQueue([a, b]);
    expect(result).toHaveLength(1);
    expect(result[0].saved).toBe(false);
  });

  it("never merges operations from different accounts", () => {
    const a = saved("ex-1", true, "user-a", 100);
    const b = saved("ex-1", false, "user-b", 100);
    expect(dedupeQueue([a, b])).toHaveLength(2);
  });

  it("keeps distinct exercises", () => {
    expect(dedupeQueue([saved("ex-1", true), saved("ex-2", true)])).toHaveLength(2);
  });

  it("keeps one session operation per client id", () => {
    const first = createWorkoutSessionOperation({ clientId: "live-1", sets: [] }, "user-a");
    const second = { ...createWorkoutSessionOperation({ clientId: "live-1", sets: [] }, "user-a"), createdAt: first.createdAt + 5 };
    expect(dedupeQueue([first, second])).toHaveLength(1);
  });

  it("keeps every set of the same exercise in one session", () => {
    const one = createExerciseHistoryOperation({ clientId: "set-1", sessionId: "s1", exerciseId: "squat" }, "user-a");
    const two = createExerciseHistoryOperation({ clientId: "set-2", sessionId: "s1", exerciseId: "squat" }, "user-a");
    expect(dedupeQueue([one, two])).toHaveLength(2);
  });
});

describe("backoff", () => {
  it("grows exponentially and caps at 30s", () => {
    expect(backoffDelay(0)).toBe(1000);
    expect(backoffDelay(1)).toBe(2000);
    expect(backoffDelay(3)).toBe(8000);
    expect(backoffDelay(10)).toBe(30000);
  });
});

describe("persistence", () => {
  it("round-trips through localStorage", async () => {
    const op = createOperation("ex-1", true, "user-a");
    await saveQueue([op]);
    const loaded = await loadQueue();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe(op.id);
    expect(loaded[0].userId).toBe("user-a");
  });
});

describe("processQueue", () => {
  it("executes only the active account and leaves others parked", async () => {
    const a = saved("ex-1", true, "user-a");
    const b = saved("ex-2", true, "user-b");
    const executor = vi.fn().mockResolvedValue({ ok: true });
    const { queue, status } = await processQueue([a, b], executor, undefined, { userId: "user-a" });
    expect(executor).toHaveBeenCalledTimes(1);
    expect(executor.mock.calls[0][0].userId).toBe("user-a");
    expect(queue).toHaveLength(1);
    expect(queue[0].userId).toBe("user-b");
    expect(status).toBe("success");
  });

  it("never executes anonymous operations", async () => {
    const op = saved("ex-1", true, ANONYMOUS_USER);
    const executor = vi.fn();
    const { queue, status } = await processQueue([op], executor, undefined, { userId: "user-a" });
    expect(executor).not.toHaveBeenCalled();
    expect(queue).toHaveLength(1);
    expect(queue[0].userId).toBe(ANONYMOUS_USER);
    // Nothing is pending for the active account, so the drain itself is idle.
    expect(status).toBe("idle");
  });

  it("refuses to run without an active account", async () => {
    const executor = vi.fn();
    const op = saved("ex-1", true);
    const { status } = await processQueue([op], executor);
    expect(executor).not.toHaveBeenCalled();
    expect(status).toBe("blocked");
  });

  it("succeeds and empties the queue for this account", async () => {
    const executor = vi.fn().mockResolvedValue({ ok: true });
    const { queue, status } = await processQueue([saved("ex-1", true)], executor, undefined, { userId: "user-a" });
    expect(queue).toHaveLength(0);
    expect(status).toBe("success");
    expect(executor).toHaveBeenCalledOnce();
  });

  it("keeps failures queued with a backoff timestamp", async () => {
    const executor = vi.fn().mockResolvedValue({ ok: false, error: "network" });
    const { queue, status } = await processQueue([saved("ex-1", true)], executor, undefined, {
      userId: "user-a",
      now: 1_000,
    });
    expect(queue).toHaveLength(1);
    expect(queue[0].attempts).toBe(1);
    expect(queue[0].lastError).toBe("network");
    expect(queue[0].nextAttemptAt).toBe(3_000);
    expect(status).toBe("idle");
  });

  it("respects an unexpired backoff window", async () => {
    const op = { ...saved("ex-1", true), attempts: 2, nextAttemptAt: 60_000 };
    const executor = vi.fn();
    const { queue } = await processQueue([op], executor, undefined, { userId: "user-a", now: 10_000 });
    expect(executor).not.toHaveBeenCalled();
    expect(queue).toHaveLength(1);
  });

  it("retries once the backoff window has passed", async () => {
    const op = { ...saved("ex-1", true), attempts: 2, nextAttemptAt: 60_000 };
    const executor = vi.fn().mockResolvedValue({ ok: true });
    const { queue } = await processQueue([op], executor, undefined, { userId: "user-a", now: 61_000 });
    expect(executor).toHaveBeenCalledOnce();
    expect(queue).toHaveLength(0);
  });

  it("skips operations that exhausted their attempts", async () => {
    const op = { ...saved("ex-1", true), attempts: MAX_ATTEMPTS };
    const executor = vi.fn();
    const { queue, status } = await processQueue([op], executor, undefined, { userId: "user-a" });
    expect(executor).not.toHaveBeenCalled();
    expect(queue).toHaveLength(1);
    expect(status).toBe("error");
  });

  it("does not execute while offline", async () => {
    const original = navigator.onLine;
    Object.defineProperty(navigator, "onLine", { value: false, writable: true, configurable: true });
    const executor = vi.fn();
    const { status } = await processQueue([saved("ex-1", true)], executor, undefined, { userId: "user-a" });
    expect(status).toBe("offline");
    expect(executor).not.toHaveBeenCalled();
    Object.defineProperty(navigator, "onLine", { value: original, writable: true, configurable: true });
  });

  it("handles an empty queue", async () => {
    const executor = vi.fn();
    const { queue, status } = await processQueue([], executor, undefined, { userId: "user-a" });
    expect(queue).toHaveLength(0);
    expect(status).toBe("success");
    expect(executor).not.toHaveBeenCalled();
  });

  it("dedupes a conflicting toggle so the last one wins", async () => {
    const a = saved("ex-1", true, "user-a", 100);
    const b = saved("ex-1", false, "user-a", 200);
    const executor = vi.fn().mockResolvedValue({ ok: true });
    await processQueue([a, b], executor, undefined, { userId: "user-a" });
    expect(executor).toHaveBeenCalledOnce();
    expect(executor.mock.calls[0][0].saved).toBe(false);
  });

  it("survives an executor that throws", async () => {
    const executor = vi.fn().mockRejectedValue(new Error("boom"));
    const { queue } = await processQueue([saved("ex-1", true)], executor, undefined, { userId: "user-a" });
    expect(queue).toHaveLength(1);
    expect(queue[0].lastError).toBe("boom");
  });
});

describe("queue diagnostics", () => {
  const queue: SyncOperation[] = [
    saved("ex-1", true, "user-a"),
    { ...saved("ex-2", true, "user-a"), attempts: MAX_ATTEMPTS },
    saved("ex-3", true, "user-b"),
    saved("ex-4", true, ANONYMOUS_USER),
  ];

  it("counts pending, failed, parked and blocked operations", () => {
    expect(queueStats(queue, "user-a")).toEqual({ pending: 1, failed: 1, parked: 1, blocked: 1 });
  });

  it("filters operations for the active account only", () => {
    expect(operationsForUser(queue, "user-a").map((op) => op.exerciseId)).toEqual(["ex-1", "ex-2"]);
    expect(operationsForUser(queue, null)).toEqual([]);
  });

  it("resets only this account's failed operations", () => {
    const reset = retryFailedOperations(queue, "user-a");
    const mine = reset.filter((op) => op.userId === "user-a");
    expect(mine.every((op) => op.attempts === 0)).toBe(true);
    expect(reset.filter((op) => op.userId === "user-b")[0].attempts).toBe(0);
  });
});

describe("executeOperation", () => {
  it("posts the operation body to the right endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    const result = await executeOperation(saved("ex-1", true));
    expect(result.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/saved-exercises");
    expect(JSON.parse(init.body)).toEqual({ exerciseId: "ex-1", saved: true });
    vi.unstubAllGlobals();
  });

  it("sends a DELETE for a routine tombstone", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    const op = {
      ...createWorkoutSessionOperation({}, "user-a"),
      type: "save-routine" as const,
      payload: { clientId: "my-plan", deleted: true },
    };
    const result = await executeOperation(op);
    expect(result.ok).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/routines?clientId=my-plan");
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
    vi.unstubAllGlobals();
  });

  it("refuses anonymous operations without calling the network", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await executeOperation(saved("ex-1", true, ANONYMOUS_USER));
    expect(result).toEqual({ ok: false, error: "unowned_operation" });
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
