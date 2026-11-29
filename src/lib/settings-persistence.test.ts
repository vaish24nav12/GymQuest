import { beforeEach, describe, expect, it } from "vitest";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() { return map.size; },
  };
}

describe("settings persistence (gymquest-demo-v1 localStorage)", () => {
  beforeEach(() => { (globalThis as { localStorage?: unknown }).localStorage = memoryStorage(); });

  it("persists workoutSettings, bodyMetrics, weightLogs and restores", async () => {
    const { useGymStore } = await import("./store");
    await useGymStore.persist.rehydrate();
    useGymStore.getState().updateWorkoutSettings({ prepTimerSeconds: 15, restTimerSeconds: 60, units: "lbs", ttsEnabled: false, keepScreenOn: false });
    useGymStore.getState().updateBodyMetrics({ enabled: true, heightCm: 180 });
    useGymStore.getState().addWeightLog(80, "kg");

    const raw = localStorage.getItem("gymquest-demo-v1");
    expect(raw).toBeTruthy();
    const saved = JSON.parse(raw!);
    expect(saved.state.workoutSettings.prepTimerSeconds).toBe(15);
    expect(saved.state.workoutSettings.restTimerSeconds).toBe(60);
    expect(saved.state.workoutSettings.units).toBe("lbs");
    expect(saved.state.workoutSettings.ttsEnabled).toBe(false);
    expect(saved.state.workoutSettings.keepScreenOn).toBe(false);
    expect(saved.state.bodyMetrics.enabled).toBe(true);
    expect(saved.state.bodyMetrics.heightCm).toBe(180);
    expect(saved.state.weightLogs.length).toBe(1);
    expect(saved.state.weightLogs[0].weightKg).toBe(80);
  }, 60000);

  it("restoreBackup merges + normalizes", async () => {
    const { useGymStore } = await import("./store");
    await useGymStore.persist.rehydrate();
    useGymStore.getState().restoreBackup({ workoutSettings: { prepTimerSeconds: 999, units: "lbs" }, bodyMetrics: { enabled: true }, weightLogs: [{ id: "x", date: "2026-01-01", weightKg: 75, unit: "kg" }], workoutSessions: [] });
    const s = useGymStore.getState();
    expect(s.workoutSettings.prepTimerSeconds).toBe(30);
    expect(s.workoutSettings.units).toBe("lbs");
    expect(s.bodyMetrics.enabled).toBe(true);
    expect(s.weightLogs.length).toBe(1);
  }, 60000);
});
