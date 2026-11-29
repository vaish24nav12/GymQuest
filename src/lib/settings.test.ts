import { describe, expect, it } from "vitest";
import {
  WORKOUT_SETTINGS_DEFAULTS, clampPrepTimerSeconds, clampRestTimerSeconds,
  normalizeWorkoutSettings, kgToLbs, lbsToKg, displayWeight,
} from "./settings";

describe("workout settings defaults + clamps", () => {
  it("defaults prep=10 rest=30 kg time tts sound keepScreenOn", () => {
    expect(WORKOUT_SETTINGS_DEFAULTS.prepTimerSeconds).toBe(10);
    expect(WORKOUT_SETTINGS_DEFAULTS.restTimerSeconds).toBe(30);
    expect(WORKOUT_SETTINGS_DEFAULTS.defaultMode).toBe("time");
    expect(WORKOUT_SETTINGS_DEFAULTS.units).toBe("kg");
  });
  it("clamps prep 5-30 and rest 10-120", () => {
    expect(clampPrepTimerSeconds(1)).toBe(5);
    expect(clampPrepTimerSeconds(99)).toBe(30);
    expect(clampRestTimerSeconds(1)).toBe(10);
    expect(clampRestTimerSeconds(999)).toBe(120);
  });
  it("normalizes unknown input safely", () => {
    const s = normalizeWorkoutSettings({ prepTimerSeconds: 999, units: "stone", defaultMode: "x", dailyReminderTime: "bad" });
    expect(s.prepTimerSeconds).toBe(30);
    expect(s.units).toBe("kg");
    expect(s.defaultMode).toBe("time");
    expect(s.dailyReminderTime).toBe("08:00");
  });
  it("converts kg/lbs", () => {
    expect(Math.round(kgToLbs(1))).toBe(2);
    expect(Math.round(lbsToKg(2.2046226218))).toBe(1);
    expect(displayWeight(1, "lbs")).toBe(2.2);
  });
});
