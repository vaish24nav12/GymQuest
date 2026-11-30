import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  createOperation,
  dedupeQueue,
  backoffDelay,
  processQueue,
  loadQueue,
  saveQueue,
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

describe("offline-sync", () => {
  it("createOperation produces a valid operation", () => {
    const op = createOperation("ex-1", true);
    expect(op.type).toBe("save-exercise");
    expect(op.exerciseId).toBe("ex-1");
    expect(op.saved).toBe(true);
    expect(op.attempts).toBe(0);
    expect(typeof op.id).toBe("string");
  });

  it("dedupeQueue keeps latest per exercise", () => {
    const a = createOperation("ex-1", true);
    const b = { ...createOperation("ex-1", false), createdAt: a.createdAt + 1 };
    const result = dedupeQueue([a, b]);
    expect(result).toHaveLength(1);
    expect(result[0].saved).toBe(false);
  });

  it("dedupeQueue keeps distinct exercises", () => {
    const a = createOperation("ex-1", true);
    const b = createOperation("ex-2", true);
    expect(dedupeQueue([a, b])).toHaveLength(2);
  });

  it("backoffDelay grows exponentially and caps", () => {
    expect(backoffDelay(0)).toBe(1000);
    expect(backoffDelay(1)).toBe(2000);
    expect(backoffDelay(10)).toBe(30000);
  });

  it("saveQueue and loadQueue round-trip via localStorage", async () => {
    const op = createOperation("ex-1", true);
    await saveQueue([op]);
    const loaded = await loadQueue();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe(op.id);
  });

  it("processQueue succeeds and empties queue", async () => {
    const op = createOperation("ex-1", true);
    const executor = vi.fn().mockResolvedValue({ ok: true });
    const { queue, status } = await processQueue([op], executor);
    expect(queue).toHaveLength(0);
    expect(status).toBe("success");
    expect(executor).toHaveBeenCalledOnce();
  });

  it("processQueue retries on failure and keeps queue", async () => {
    const op = createOperation("ex-1", true);
    const executor = vi.fn().mockResolvedValue({ ok: false, error: "network" });
    const { queue, status } = await processQueue([op], executor);
    expect(queue).toHaveLength(1);
    expect(queue[0].attempts).toBe(1);
    expect(status).not.toBe("success");
  });

  it("processQueue skips ops that exceeded max attempts", async () => {
    const op = { ...createOperation("ex-1", true), attempts: 5 };
    const executor = vi.fn();
    const { queue } = await processQueue([op], executor);
    expect(executor).not.toHaveBeenCalled();
    expect(queue).toHaveLength(1);
  });

  it("processQueue reports offline when navigator.onLine is false", async () => {
    const original = navigator.onLine;
    Object.defineProperty(navigator, "onLine", { value: false, writable: true, configurable: true });
    const op = createOperation("ex-1", true);
    const executor = vi.fn();
    const { status } = await processQueue([op], executor);
    expect(status).toBe("offline");
    expect(executor).not.toHaveBeenCalled();
    Object.defineProperty(navigator, "onLine", { value: original, writable: true, configurable: true });
  });

  it("processQueue handles empty queue", async () => {
    const executor = vi.fn();
    const { queue, status } = await processQueue([], executor);
    expect(queue).toHaveLength(0);
    expect(status).toBe("success");
    expect(executor).not.toHaveBeenCalled();
  });

  it("processQueue conflict: last operation wins via dedupe", async () => {
    const a = createOperation("ex-1", true);
    const b = { ...createOperation("ex-1", false), createdAt: a.createdAt + 1 };
    const executor = vi.fn().mockResolvedValue({ ok: true });
    const { queue } = await processQueue([a, b], executor);
    expect(queue).toHaveLength(0);
    // Only one call should be made (deduped).
    expect(executor).toHaveBeenCalledOnce();
  });
});
