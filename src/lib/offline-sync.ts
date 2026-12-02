// Offline-first synchronisation engine.
//
// Durable queue (IndexedDB when available, localStorage otherwise) for every cloud
// write category. Operations are scoped to the account that created them and are only
// executed while that account is the active session. Operations belonging to another
// account are parked, not deleted, so signing out never destroys unsynchronised work.
//
// Retry policy: bounded exponential backoff (1s → 30s), MAX_ATTEMPTS per operation.
// Operations that exhaust their attempts stay in the queue, are reported as failed and
// can be reset with `retryFailedOperations`.

export type SyncOperationType =
  | "save-exercise"
  | "unsave-exercise"
  | "save-preference"
  | "save-routine"
  | "save-workout-session"
  | "save-exercise-history";

export type SyncOperation = {
  id: string;
  type: SyncOperationType;
  exerciseId?: string;
  saved?: boolean;
  payload?: Record<string, unknown>;
  /** Account that owns this operation. Never rewritten when another user signs in. */
  userId: string;
  createdAt: number;
  attempts: number;
  lastError?: string;
  /** Earliest time the next attempt may run (backoff). */
  nextAttemptAt?: number;
};

export type SyncStatus = "idle" | "syncing" | "offline" | "error" | "success" | "blocked";

export type QueueStats = {
  pending: number;
  failed: number;
  parked: number;
  blocked: number;
};

const DB_NAME = "gymquest-sync";
const STORE = "operations";
const LS_KEY = "gymquest-sync-queue";

export const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 30_000;

/** Operations without an owner are never executed; they are quarantined as anonymous. */
export const ANONYMOUS_USER = "anonymous";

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

/** Coerce stored rows from older builds: missing owner becomes anonymous, never dropped. */
export function normalizeQueue(raw: unknown): SyncOperation[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((op): op is Record<string, unknown> => typeof op === "object" && op !== null)
    .map((op) => ({
      ...(op as unknown as SyncOperation),
      userId: typeof op.userId === "string" && op.userId ? op.userId : ANONYMOUS_USER,
      attempts: Number.isFinite(Number(op.attempts)) ? Number(op.attempts) : 0,
    }))
    .filter((op) => typeof op.id === "string" && typeof op.type === "string");
}

export async function loadQueue(): Promise<SyncOperation[]> {
  const db = await openDB();
  if (db) {
    return new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve(normalizeQueue(req.result));
      req.onerror = () => resolve([]);
    });
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? normalizeQueue(JSON.parse(raw)) : [];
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
    // Storage full or unavailable: the caller still holds the in-memory queue.
  }
}

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createOperation(exerciseId: string, saved: boolean, userId: string): SyncOperation {
  return {
    id: newId(),
    type: saved ? "save-exercise" : "unsave-exercise",
    exerciseId,
    saved,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

export function createPreferenceOperation(patch: Record<string, unknown>, userId: string): SyncOperation {
  return {
    id: newId(),
    type: "save-preference",
    payload: patch,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

export function createRoutineOperation(payload: Record<string, unknown>, userId: string): SyncOperation {
  return {
    id: newId(),
    type: "save-routine",
    payload,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

export function createWorkoutSessionOperation(payload: Record<string, unknown>, userId: string): SyncOperation {
  return {
    id: newId(),
    type: "save-workout-session",
    payload,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

export function createExerciseHistoryOperation(payload: Record<string, unknown>, userId: string): SyncOperation {
  return {
    id: newId(),
    type: "save-exercise-history",
    payload,
    userId,
    createdAt: Date.now(),
    attempts: 0,
  };
}

function dedupeKey(op: SyncOperation): string {
  switch (op.type) {
    case "save-exercise":
    case "unsave-exercise":
      return `${op.userId}:ex:${op.exerciseId ?? ""}`;
    case "save-workout-session":
      return `${op.userId}:ws:${String(op.payload?.clientId ?? op.payload?.title ?? op.id)}`;
    case "save-exercise-history":
      // One op per set: each set carries its own client id.
      return `${op.userId}:eh:${String(
        op.payload?.clientId ??
          `${op.payload?.sessionId ?? ""}:${op.payload?.exerciseId ?? ""}:${op.payload?.completedAt ?? ""}:${op.payload?.reps ?? ""}:${op.payload?.weight ?? ""}`,
      )}`;
    case "save-routine":
      return `${op.userId}:rt:${String(op.payload?.clientId ?? op.payload?.id ?? "routine")}`;
    case "save-preference":
      return `${op.userId}:pref`;
    default:
      return `${op.userId}:${(op as SyncOperation).type}`;
  }
}

/** Keep only the newest operation per logical record, oldest first. */
export function dedupeQueue(queue: SyncOperation[]): SyncOperation[] {
  const latest = new Map<string, SyncOperation>();
  for (const op of queue) {
    const key = dedupeKey(op);
    const prev = latest.get(key);
    // `>=` lets a later enqueue in the same millisecond win, which matters when a
    // session operation is re-queued with more sets.
    if (!prev || op.createdAt >= prev.createdAt) latest.set(key, op);
  }
  return [...latest.values()].sort((a, b) => a.createdAt - b.createdAt);
}

export function backoffDelay(attempts: number): number {
  return Math.min(BASE_DELAY_MS * Math.pow(2, attempts), MAX_DELAY_MS);
}

/** Operations that may be executed for this account right now. */
export function operationsForUser(queue: SyncOperation[], userId: string | null | undefined): SyncOperation[] {
  if (!userId || userId === ANONYMOUS_USER) return [];
  return queue.filter((op) => op.userId === userId);
}

export function queueStats(queue: SyncOperation[], userId: string | null | undefined): QueueStats {
  const stats: QueueStats = { pending: 0, failed: 0, parked: 0, blocked: 0 };
  for (const op of queue) {
    if (op.userId === ANONYMOUS_USER) {
      stats.blocked += 1;
      continue;
    }
    if (userId && op.userId !== userId) {
      stats.parked += 1;
      continue;
    }
    if ((op.attempts ?? 0) >= MAX_ATTEMPTS) stats.failed += 1;
    else stats.pending += 1;
  }
  return stats;
}

export interface ProcessOptions {
  /** Active account. Only operations with this owner are executed. */
  userId?: string | null;
  /** Injectable clock for tests. */
  now?: number;
}

/**
 * Execute the queue for one account.
 *
 * - operations for other accounts and anonymous operations are preserved untouched;
 * - failures stay queued with a backoff timestamp;
 * - exhausted operations stay queued and are reported as failures, never silently dropped.
 */
export async function processQueue(
  queue: SyncOperation[],
  executor: (op: SyncOperation) => Promise<{ ok: boolean; error?: string }>,
  onProgress?: (status: SyncStatus, remaining: number) => void,
  options: ProcessOptions = {},
): Promise<{ queue: SyncOperation[]; status: SyncStatus }> {
  const { userId = null, now = Date.now() } = options;

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    onProgress?.("offline", queue.length);
    return { queue, status: "offline" };
  }

  if (!userId || userId === ANONYMOUS_USER) {
    onProgress?.("blocked", queue.length);
    return { queue, status: "blocked" };
  }

  const context = dedupeQueue(queue);
  const untouched: SyncOperation[] = [];
  const mine: SyncOperation[] = [];
  for (const op of context) {
    if (op.userId === userId) mine.push(op);
    else untouched.push(op);
  }

  if (mine.length === 0) {
    onProgress?.(untouched.length === 0 ? "success" : "idle", untouched.length);
    return { queue: untouched, status: untouched.length === 0 ? "success" : "idle" };
  }

  onProgress?.("syncing", mine.length);
  const remaining: SyncOperation[] = [];

  for (const op of mine) {
    if ((op.attempts ?? 0) >= MAX_ATTEMPTS) {
      remaining.push(op);
      continue;
    }
    if (op.nextAttemptAt && op.nextAttemptAt > now) {
      remaining.push(op);
      continue;
    }
    let result: { ok: boolean; error?: string };
    try {
      result = await executor(op);
    } catch (error) {
      result = { ok: false, error: error instanceof Error ? error.message : "executor_error" };
    }
    if (result.ok) continue;
    const attempts = (op.attempts ?? 0) + 1;
    remaining.push({
      ...op,
      attempts,
      lastError: result.error,
      nextAttemptAt: now + backoffDelay(attempts),
    });
  }

  const finalQueue = dedupeQueue([...untouched, ...remaining]);
  await saveQueue(finalQueue);

  const mineLeft = remaining.length;
  if (mineLeft === 0) {
    onProgress?.("success", finalQueue.length);
    return { queue: finalQueue, status: "success" };
  }
  const permanentlyFailed = remaining.some((op) => (op.attempts ?? 0) >= MAX_ATTEMPTS);
  const status: SyncStatus = permanentlyFailed ? "error" : "idle";
  onProgress?.(status, finalQueue.length);
  return { queue: finalQueue, status };
}

/** Reset exhausted operations so the next drain retries them. Returns the new queue. */
export function retryFailedOperations(queue: SyncOperation[], userId: string): SyncOperation[] {
  return queue.map((op) =>
    op.userId === userId && (op.attempts ?? 0) >= MAX_ATTEMPTS
      ? { ...op, attempts: 0, lastError: undefined, nextAttemptAt: undefined }
      : op,
  );
}

/** Explicit wipe, used only by "reset account" — never by sign-out. */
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
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
}

function endpointFor(op: SyncOperation): string | null {
  switch (op.type) {
    case "save-exercise":
    case "unsave-exercise":
      return "/api/saved-exercises";
    case "save-preference":
      return "/api/preferences";
    case "save-routine":
      return "/api/routines";
    case "save-workout-session":
      return "/api/workout-sessions";
    case "save-exercise-history":
      return "/api/exercise-history";
    default:
      return null;
  }
}

export function operationBody(op: SyncOperation): Record<string, unknown> {
  if (op.type === "save-exercise" || op.type === "unsave-exercise") {
    return { exerciseId: op.exerciseId, saved: op.saved ?? op.type === "save-exercise" };
  }
  return op.payload ?? {};
}

export async function executeOperation(op: SyncOperation): Promise<{ ok: boolean; error?: string }> {
  const endpoint = endpointFor(op);
  if (!endpoint) return { ok: false, error: "unknown_type" };
  if (op.userId === ANONYMOUS_USER) return { ok: false, error: "unowned_operation" };
  try {
    // Routine deletion is a soft delete so other devices receive a tombstone.
    if (op.type === "save-routine" && op.payload?.deleted) {
      const clientId = String(op.payload.clientId ?? "");
      if (!clientId) return { ok: false, error: "missing_client_id" };
      const res = await fetch(`/api/routines?clientId=${encodeURIComponent(clientId)}`, { method: "DELETE" });
      if (res.ok) return { ok: true };
      if (res.status === 401) return { ok: false, error: "unauthenticated" };
      return { ok: false, error: `http_${res.status}` };
    }
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(operationBody(op)),
    });
    if (res.ok) return { ok: true };
    if (res.status === 401) return { ok: false, error: "unauthenticated" };
    if (res.status === 400) return { ok: false, error: "invalid_operation" };
    return { ok: false, error: `http_${res.status}` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "network" };
  }
}
