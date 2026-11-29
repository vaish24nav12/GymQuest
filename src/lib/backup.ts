/** JSON backup export/validation for local-first data transfer. Pure. */
export const BACKUP_FORMAT = "gymquest-backup";
export const BACKUP_VERSION = 1;
export const BACKUP_FILENAME = "gymquest-export.json";

export interface GymQuestBackup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  data: Record<string, unknown>; // persisted store state (workout history, settings, metrics...)
}

export function createBackup(data: Record<string, unknown>, now = new Date()): GymQuestBackup {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), data };
}

export function serializeBackup(backup: GymQuestBackup): string {
  return JSON.stringify(backup, null, 2);
}

export type BackupValidation = { ok: true; backup: GymQuestBackup } | { ok: false; error: string };

export function validateBackup(raw: unknown): BackupValidation {
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { return { ok: false, error: "Invalid JSON" }; }
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Backup must be a JSON object" };
  const obj = raw as Record<string, unknown>;

  // Accept our envelope {format,version,data}
  if (obj.format !== undefined || obj.version !== undefined) {
    if (obj.format !== BACKUP_FORMAT) {
      // zustand persist shape {state, version} handled below
      if (obj.state && typeof obj.state === "object" && !Array.isArray(obj.state)) {
        return { ok: true, backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date(0).toISOString(), data: obj.state as Record<string, unknown> } };
      }
      return { ok: false, error: `Unknown format: ${String(obj.format)}` };
    }
    if (typeof obj.version !== "number" || obj.version < 1 || obj.version > BACKUP_VERSION) return { ok: false, error: `Unsupported version: ${String(obj.version)}` };
    if (!obj.data || typeof obj.data !== "object" || Array.isArray(obj.data)) return { ok: false, error: "Missing data" };
    if (typeof obj.exportedAt !== "string") return { ok: false, error: "Missing exportedAt" };
    return { ok: true, backup: obj as unknown as GymQuestBackup };
  }

  // Accept a raw persisted zustand snapshot {"state": {...}, "version": n}
  if (obj.state && typeof obj.state === "object" && !Array.isArray(obj.state)) {
    return { ok: true, backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date(0).toISOString(), data: obj.state as Record<string, unknown> } };
  }

  // Accept a bare data object (e.g. directly exported store fields)
  const looksLikeStore = ["workoutSessions", "workoutSettings", "bodyMetrics", "weightLogs", "preferences", "sessions", "gymquest-demo-v1"].some((k) => k in obj);
  if (looksLikeStore) return { ok: true, backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date(0).toISOString(), data: obj } };

  return { ok: false, error: "Unrecognized backup shape" };
}

/** JSON-safe parse + validate. */
export function parseBackup(text: string): BackupValidation {
  return validateBackup(text);
}
