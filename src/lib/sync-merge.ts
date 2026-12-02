/**
 * Pure merge rules for cloud hydration.
 *
 * Everything here is deterministic and free of React, fetch and browser APIs so the
 * conflict rules can be unit-tested directly. `store.hydrateFromCloud()` is the only
 * caller; it supplies the pending-operation key set from the offline queue.
 *
 * Conflict policy (full write-up in docs/PHASE_2I_CONFLICT_RESOLUTION.md):
 *   1. Pending local operations always win. Hydration never overwrites a record that
 *      has an operation waiting in the queue.
 *   2. Records are identified by a stable client id, falling back to the server id.
 *   3. Workout sessions and history are append-only. Repeated hydration takes the
 *      union of sets keyed by set id, so no set is ever lost or duplicated.
 *   4. Saved exercises treat the cloud as authoritative only for ids with no pending
 *      toggle.
 *   5. Routines compare `updated_at`. Local-only routines are kept; cloud tombstones
 *      remove them unless a local operation is pending.
 */

import type { WorkoutPlan, WorkoutSession, WorkoutSet } from "./workouts";
import type { SyncOperation } from "./offline-sync";
import type { UserPreferences } from "./types";

export interface PendingKeys {
  sessions: Set<string>;
  history: Set<string>;
  saved: Set<string>;
  routines: Set<string>;
  preferences: boolean;
}

export const EMPTY_PENDING: PendingKeys = {
  sessions: new Set(),
  history: new Set(),
  saved: new Set(),
  routines: new Set(),
  preferences: false,
};

/** Build the set of record keys touched by queued operations. */
export function pendingKeysFromQueue(queue: SyncOperation[], userId?: string): PendingKeys {
  const keys: PendingKeys = {
    sessions: new Set(),
    history: new Set(),
    saved: new Set(),
    routines: new Set(),
    preferences: false,
  };
  for (const op of queue) {
    if (userId && op.userId !== userId) continue;
    if (op.type === "save-workout-session") {
      const id = String(op.payload?.clientId ?? op.payload?.title ?? "");
      if (id) keys.sessions.add(id);
    } else if (op.type === "save-exercise-history") {
      const id = String(op.payload?.clientId ?? op.payload?.sessionId ?? "");
      if (id) keys.history.add(id);
    } else if (op.type === "save-exercise" || op.type === "unsave-exercise") {
      if (op.exerciseId) keys.saved.add(op.exerciseId);
    } else if (op.type === "save-routine") {
      const id = String(op.payload?.clientId ?? op.payload?.id ?? "");
      if (id) keys.routines.add(id);
    } else if (op.type === "save-preference") {
      keys.preferences = true;
    }
  }
  return keys;
}

// ---------------------------------------------------------------------------
// Server rows
// ---------------------------------------------------------------------------

export interface ServerSessionRow {
  id: string;
  client_id?: string | null;
  title?: string | null;
  started_at: string;
  ended_at?: string | null;
  note?: string | null;
  sets?: unknown;
  updated_at?: string | null;
}

export interface ServerHistoryRow {
  id: string;
  client_id?: string | null;
  session_id?: string | null;
  exercise_id: string;
  reps: number;
  weight: number;
  unit?: string | null;
  performed_at: string;
  note?: string | null;
}

export interface ServerRoutineRow {
  id: string;
  client_id?: string | null;
  name: string;
  description?: string | null;
  exercises?: unknown;
  updated_at?: string | null;
  created_at?: string | null;
  deleted_at?: string | null;
}

/** Server id that stays stable across retries and devices. */
export function stableId(row: { id: string; client_id?: string | null }): string {
  return row.client_id || row.id;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toSet(raw: unknown, fallbackExerciseId: string, fallbackTime: string, index: number): WorkoutSet | null {
  if (!isRecord(raw)) return null;
  const exerciseId = typeof raw.exerciseId === "string" && raw.exerciseId ? raw.exerciseId : fallbackExerciseId;
  const reps = Number(raw.reps ?? 0);
  const weight = Number(raw.weight ?? 0);
  if (!exerciseId || !Number.isFinite(reps) || !Number.isFinite(weight)) return null;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `${exerciseId}-${fallbackTime}-${index}`,
    exerciseId,
    exerciseName: typeof raw.exerciseName === "string" && raw.exerciseName ? raw.exerciseName : exerciseId,
    setNumber: Number(raw.setNumber ?? index + 1) || index + 1,
    reps,
    weight,
    restSeconds: Number(raw.restSeconds ?? 0) || 0,
    completedAt: typeof raw.completedAt === "string" && raw.completedAt ? raw.completedAt : fallbackTime,
  };
}

export function sessionFromRow(row: ServerSessionRow): WorkoutSession {
  const startedAt = row.started_at;
  const rawSets = Array.isArray(row.sets) ? row.sets : [];
  const sets = rawSets
    .map((raw, index) => toSet(raw, "", startedAt, index))
    .filter((set): set is WorkoutSet => set !== null);
  return {
    id: stableId(row),
    startedAt,
    endedAt: row.ended_at ?? startedAt,
    planName: row.title ?? undefined,
    sets,
    note: row.note ?? undefined,
    updatedAt: row.updated_at ?? undefined,
  };
}

/** Union two versions of the same session by set id. Server values win on clashes. */
export function mergeSessionSets(local: WorkoutSession, cloud: WorkoutSession): WorkoutSession {
  const byId = new Map<string, WorkoutSet>();
  for (const set of local.sets) byId.set(set.id, set);
  for (const set of cloud.sets) byId.set(set.id, set);
  const sets = [...byId.values()].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  return {
    ...cloud,
    // Keep the real session boundaries: the earliest start and the latest end.
    startedAt: minTime(cloud.startedAt ?? local.startedAt, sets[0]?.completedAt) ?? cloud.startedAt,
    endedAt: maxTime(cloud.endedAt ?? local.endedAt, sets[sets.length - 1]?.completedAt) ?? cloud.endedAt,
    sets,
    updatedAt: maxTime(local.updatedAt, cloud.updatedAt),
  };
}

function minTime(a?: string | null, b?: string | null): string | undefined {
  if (!a) return b ?? undefined;
  if (!b) return a;
  return a < b ? a : b;
}

function maxTime(a?: string | null, b?: string | null): string | undefined {
  if (!a) return b ?? undefined;
  if (!b) return a;
  return a > b ? a : b;
}

export interface MergeResult<T> {
  items: T[];
  added: number;
  updated: number;
  skipped: number;
}

/** Merge cloud sessions into local ones without losing local-only work. */
export function mergeSessions(
  local: WorkoutSession[],
  cloud: WorkoutSession[],
  pending: PendingKeys,
): MergeResult<WorkoutSession> {
  const merged = [...local];
  let added = 0;
  let updated = 0;
  let skipped = 0;
  const indexById = new Map(merged.map((session, index) => [session.id, index]));

  for (const incoming of cloud) {
    if (!incoming.id) continue;
    if (pending.sessions.has(incoming.id)) {
      skipped += 1;
      continue;
    }
    const at = indexById.get(incoming.id);
    if (at === undefined) {
      indexById.set(incoming.id, merged.length);
      merged.push(incoming);
      added += 1;
      continue;
    }
    const current = merged[at];
    const next = mergeSessionSets(current, incoming);
    const changed =
      next.sets.length !== current.sets.length ||
      next.endedAt !== current.endedAt ||
      next.startedAt !== current.startedAt ||
      next.planName !== current.planName;
    if (changed) updated += 1;
    merged[at] = next;
  }

  merged.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return { items: merged, added, updated, skipped };
}

/**
 * Rebuild sessions for history rows whose session is not present in the cloud
 * session list (legacy rows written before sets were stored). Existing session ids
 * are skipped so the same data is never counted twice.
 */
export function sessionsFromHistory(
  rows: ServerHistoryRow[],
  existingIds: Set<string>,
  exerciseName?: (exerciseId: string) => string | undefined,
): WorkoutSession[] {
  const grouped = new Map<string, ServerHistoryRow[]>();
  for (const row of rows) {
    const sessionId = row.session_id || `history-${row.id}`;
    if (existingIds.has(sessionId)) continue;
    const bucket = grouped.get(sessionId) ?? [];
    bucket.push(row);
    grouped.set(sessionId, bucket);
  }

  const sessions: WorkoutSession[] = [];
  for (const [sessionId, bucket] of grouped) {
    const ordered = [...bucket].sort((a, b) => a.performed_at.localeCompare(b.performed_at));
    const sets: WorkoutSet[] = ordered.map((row, index) => ({
      id: row.client_id || `history-${row.id}`,
      exerciseId: row.exercise_id,
      exerciseName: exerciseName?.(row.exercise_id) ?? row.exercise_id,
      setNumber: index + 1,
      reps: Number(row.reps) || 0,
      weight: Number(row.weight) || 0,
      restSeconds: 0,
      completedAt: row.performed_at,
    }));
    sessions.push({
      id: sessionId,
      startedAt: sets[0]?.completedAt ?? ordered[0]?.performed_at ?? new Date(0).toISOString(),
      endedAt: sets[sets.length - 1]?.completedAt ?? ordered[ordered.length - 1]?.performed_at ?? new Date(0).toISOString(),
      sets,
      note: ordered[0]?.note ?? undefined,
      updatedAt: ordered[ordered.length - 1]?.performed_at,
    });
  }
  return sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

/** Saved exercises: cloud wins for ids with no queued toggle. */
export function mergeSavedExercises(local: string[], cloud: string[], pending: PendingKeys): string[] {
  const next = new Set(cloud.filter((id) => !pending.saved.has(id)));
  for (const id of local) {
    if (pending.saved.has(id)) next.add(id);
  }
  return [...next].sort();
}

/** Preferences: a queued local write wins; otherwise the cloud is authoritative. */
export function mergePreferences(
  local: UserPreferences,
  cloud: Record<string, unknown> | null | undefined,
  pending: PendingKeys,
): UserPreferences {
  if (!cloud || pending.preferences) return local;
  const merged: UserPreferences = { ...local };
  if (cloud.theme === "light" || cloud.theme === "dark" || cloud.theme === "system") merged.theme = cloud.theme;
  if (typeof cloud.sound_enabled === "boolean") merged.soundEnabled = cloud.sound_enabled;
  if (typeof cloud.reduced_motion === "boolean") merged.reducedMotion = cloud.reduced_motion;
  if (typeof cloud.quiet_hours === "boolean") merged.quietHours = cloud.quiet_hours;
  if (isRecord(cloud.notifications)) merged.notifications = { ...merged.notifications, ...cloud.notifications } as UserPreferences["notifications"];
  if (isRecord(cloud.privacy)) merged.privacy = { ...merged.privacy, ...cloud.privacy } as UserPreferences["privacy"];
  if (Array.isArray(cloud.accessibility_needs)) {
    merged.accessibilityNeeds = cloud.accessibility_needs.filter((value): value is string => typeof value === "string");
  }
  return merged;
}

function planGoal(value: unknown): WorkoutPlan["goal"] {
  return value === "strength" || value === "muscle" || value === "conditioning" ? value : "strength";
}

export function routineFromRow(row: ServerRoutineRow): WorkoutPlan {
  const days = Array.isArray(row.exercises) ? row.exercises : [];
  return {
    id: stableId(row),
    name: row.name,
    goal: planGoal(row.description),
    days: days.filter(isRecord) as unknown as WorkoutPlan["days"],
    custom: true,
    createdAt: row.created_at ?? new Date(0).toISOString(),
    updatedAt: row.updated_at ?? undefined,
  };
}

/**
 * Merge routines by id. Cloud rows win only when there is no pending local write and
 * no local tombstone. Local-only routines (prebuilt plans, offline drafts) survive.
 */
export function mergeRoutines(
  local: WorkoutPlan[],
  cloud: ServerRoutineRow[],
  pending: PendingKeys,
  tombstones: Set<string>,
): MergeResult<WorkoutPlan> {
  const merged = [...local];
  const indexById = new Map(merged.map((plan, index) => [plan.id, index]));
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of cloud) {
    const incoming = routineFromRow(row);
    const deleted = Boolean(row.deleted_at) || tombstones.has(incoming.id);
    if (deleted) {
      if (pending.routines.has(incoming.id)) {
        skipped += 1;
        continue;
      }
      const at = indexById.get(incoming.id);
      if (at !== undefined) {
        merged.splice(at, 1);
        indexById.clear();
        merged.forEach((plan, index) => indexById.set(plan.id, index));
        updated += 1;
      }
      continue;
    }
    if (pending.routines.has(incoming.id)) {
      skipped += 1;
      continue;
    }
    const at = indexById.get(incoming.id);
    if (at === undefined) {
      merged.push(incoming);
      indexById.set(incoming.id, merged.length - 1);
      added += 1;
      continue;
    }
    const current = merged[at];
    // Newer server revision wins; without timestamps, keep the local version.
    if (incoming.updatedAt && current.updatedAt && incoming.updatedAt > current.updatedAt) {
      merged[at] = incoming;
      updated += 1;
    } else if (!current.updatedAt && incoming.updatedAt) {
      merged[at] = incoming;
      updated += 1;
    } else {
      skipped += 1;
    }
  }

  return { items: merged, added, updated, skipped };
}
