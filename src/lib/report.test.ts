import { describe, expect, it } from "vitest";
import { activeDayKeys, computeBmi, computeReportSummary, computeStreakDays, estimatedKcalForDurationSeconds, monthCalendar, MODERATE_MET } from "./report";

describe("estimated kcal", () => {
  it("session duration × moderate MET", () => {
    expect(MODERATE_MET).toBe(5);
    expect(estimatedKcalForDurationSeconds(1800)).toBe(150); // 30min * 5 MET
    expect(estimatedKcalForDurationSeconds(60)).toBe(5);      // 1min * 5 MET
    expect(estimatedKcalForDurationSeconds(0)).toBe(0);
  });
  it("computeReportSummary totals", () => {
    const s = computeReportSummary([
      { startedAt: "2026-01-01T10:00:00", durationSeconds: 1800 },
      { startedAt: "2026-01-02T10:00:00", durationSeconds: 600 },
    ], 70);
    expect(s.totalWorkouts).toBe(2);
    expect(s.totalActiveMinutes).toBe(40);
    expect(s.estimatedKcal).toBe(150 + 50);
  });
});

describe("BMI", () => {
  it("kg / m^2", () => { expect(computeBmi(70, 175)?.toFixed(1)).toBe("22.9"); });
  it("invalid -> null", () => { expect(computeBmi(0, 175)).toBeNull(); expect(computeBmi(70, 0)).toBeNull(); });
});

describe("activity calendar", () => {
  const sessions = [
    { startedAt: "2026-01-05T10:00:00", durationSeconds: 600 },
    { startedAt: "2026-01-06T10:00:00", durationSeconds: 600 },
    { startedAt: "2026-01-06T18:00:00", durationSeconds: 600 },
  ];
  it("active day keys", () => { expect([...activeDayKeys(sessions)].sort()).toEqual(["2026-01-05", "2026-01-06"]); });
  it("streak", () => { expect(computeStreakDays(sessions, new Date("2026-01-06T20:00:00"))).toBe(2); });
  it("month calendar marks active days", () => {
    const days = monthCalendar(2026, 0, activeDayKeys(sessions));
    expect(days.find((d) => d.key === "2026-01-05")?.active).toBe(true);
    expect(days.find((d) => d.key === "2026-01-07")?.active).toBe(false);
  });
});
