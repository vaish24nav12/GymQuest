// Offline-first synchronization engine for saved exercises.
// Uses IndexedDB when available, falls back to localStorage.
// Operations are queued while offline and replayed with bounded exponential backoff.

export type SyncOperation = {
  id: string;
  type: "save-exercise" | "unsave-exercise" | "save-preference" | "save-routine" | "save-workout-session" | "save-exercise-history";
  exerciseId?: string;
  saved?: boolean;
  payload?: Record<string, unknown>;
  userId: string;
  createdAt: number;
  attempts: number;
  lastError?: string;
};

export type SyncStatus = "idle" | "syncing" | "offline" | "error" | "success";

const DB_NAME = "gymquest-sync";
const STORE = "operations";
const LS_KEY = "gymquest-sync-queue";

function hasIndexedDB(): boolean {
  return typeof indexedDB !== "undefined";
}

async function openDB(): Promise<IDBDatabase | null> {
  if (!hasIndexedDB()) return null;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadQueue(): Promise<SyncOperation[]> {
  const db = await openDB();
  if (db) {
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const store = tx.objectStore(STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as SyncOperation[]) ?? []);
      req.onerror = () => resolve([]);
    });
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as SyncOperation[]) : [];
  } catch {
    return [];
  }
}

export async function saveQueue(queue: SyncOperation[]): Promise<void> {
  const db = await openDB();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.clear();
      for (const op of queue) store.put(op);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return;
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export function createOperation(exerciseId: string, saved: boolean, userId: string = "anonymous"): SyncOperation {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type: saved ? "save-exercise" : "unsave-exercise",
    exerciseId,
    saved,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

export function createWorkoutSessionOperation(payload: Record<string, unknown>, userId: string = "anonymous"): SyncOperation {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type: "save-workout-session",
    payload,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

export function createExerciseHistoryOperation(payload: Record<string, unknown>, userId: string = "anonymous"): SyncOperation {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type: "save-exercise-history",
    payload,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

export function dedupeQueue(queue: SyncOperation[]): SyncOperation[] {
  const latest = new Map<string, SyncOperation>();
  for (const op of queue) {
    let key: string;
    if (op.type === "save-exercise" || op.type === "unsave-exercise") {
      key = `${op.userId}:ex:${op.exerciseId}`;
    } else if (op.type === "save-workout-session") {
      key = `${op.userId}:ws:${op.payload?.title ?? op.id}`;
    } else if (op.type === "save-exercise-history") {
      key = `${op.userId}:eh:${op.payload?.exerciseId ?? ""}:${op.payload?.sessionId ?? ""}`;
    } else {
      key = `${op.userId}:${op.type}`;
    }
    const prev = latest.get(key);
    if (!prev || op.createdAt > prev.createdAt) latest.set(key, op);
  }
  return [...latest.values()].sort((a, b) => a.createdAt - b.createdAt);
}

const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 1000;

export function backoffDelay(attempts: number): number {
  return Math.min(BASE_DELAY_MS * Math.pow(2, attempts), 30_000);
}

export async function processQueue(
  queue: SyncOperation[],
  executor: (op: SyncOperation) => Promise<{ ok: boolean; error?: string }>,
  onProgress?: (status: SyncStatus, remaining: number) => void,
): Promise<{ queue: SyncOperation[]; status: SyncStatus }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    onProgress?.("offline", queue.length);
    return { queue, status: "offline" };
  }

  let current = dedupeQueue(queue);
  onProgress?.("syncing", current.length);

  const remaining: SyncOperation[] = [];
  for (const op of current) {
    if (op.attempts >= MAX_ATTEMPTS) {
      remaining.push(op);
      continue;
    }
    const result = await executor(op);
    if (result.ok) {
      continue; // done
    }
    remaining.push({ ...op, attempts: op.attempts + 1, lastError: result.error });
  }

  const finalQueue = dedupeQueue(remaining);
  await saveQueue(finalQueue);

  if (finalQueue.length === 0) {
    onProgress?.("success", 0);
    return { queue: finalQueue, status: "success" };
  }
  const hasErrors = finalQueue.some((o) => (o.attempts ?? 0) >= MAX_ATTEMPTS);
  const status: SyncStatus = hasErrors ? "error" : "idle";
  onProgress?.(status, finalQueue.length);
  return { queue: finalQueue, status };
}

export async function clearQueue(): Promise<void> {
  const db = await openDB();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return;
  }
  try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
}

export async function executeOperation(op: SyncOperation): Promise<{ ok: boolean; error?: string }> {
  const endpoint =
    op.type === "save-exercise" || op.type === "unsave-exercise" ? "/api/saved-exercises" :
    op.type === "save-preference" ? "/api/preferences" :
    op.type === "save-routine" ? "/api/routines" :
    op.type === "save-workout-session" ? "/api/workout-sessions" :
    op.type === "save-exercise-history" ? "/api/exercise-history" : null;
  if (!endpoint) return { ok: false, error: "unknown_type" };
  try {
    let body: Record<string, unknown> = {};
    if (op.type === "save-exercise" || op.type === "unsave-exercise") {
      body = { exerciseId: op.exerciseId, saved: op.saved ?? op.type === "save-exercise" };
    } else {
      body = op.payload ?? {};
    }
    const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return { ok: true };
    if (res.status === 401) return { ok: false, error: "unauthenticated" };
    return { ok: false, error: `http_${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "network" };
  }
}
