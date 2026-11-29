import { describe, expect, it } from "vitest";
import { BACKUP_FORMAT, BACKUP_VERSION, createBackup, parseBackup, serializeBackup, validateBackup } from "./backup";

describe("backup validation", () => {
  it("roundtrip", () => {
    const backup = createBackup({ workoutSessions: [], workoutSettings: { prepTimerSeconds: 15 }, bodyMetrics: { enabled: true }, weightLogs: [] }, new Date("2026-01-01"));
    const text = serializeBackup(backup);
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.format).toBe(BACKUP_FORMAT);
      expect(parsed.backup.version).toBe(BACKUP_VERSION);
      expect((parsed.backup.data.workoutSettings as { prepTimerSeconds: number }).prepTimerSeconds).toBe(15);
    }
  });
  it("rejects invalid JSON", () => { expect(parseBackup("{nope").ok).toBe(false); });
  it("rejects unknown format", () => { expect(validateBackup({ format: "other", version: 1, data: {}, exportedAt: "" }).ok).toBe(false); });
  it("rejects unsupported version", () => { expect(validateBackup({ format: BACKUP_FORMAT, version: 999, data: {}, exportedAt: "" }).ok).toBe(false); });
  it("rejects missing data", () => { expect(validateBackup({ format: BACKUP_FORMAT, version: 1, exportedAt: "" }).ok).toBe(false); });
  it("accepts zustand persist shape", () => { expect(validateBackup({ state: { workoutSessions: [] }, version: 0 }).ok).toBe(true); });
});
