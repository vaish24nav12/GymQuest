import { describe, expect, it } from "vitest";
import { lastLoggedSet, progressiveOverloadPrefill, lastSessionMaps } from "./progressive-overload";

const history = [
  { startedAt: "2026-01-01T10:00:00", sets: [{ exerciseId: "bench-press", reps: 8, weight: 60 }, { exerciseId: "bench-press", reps: 8, weight: 62.5 }] },
  { startedAt: "2026-01-08T10:00:00", sets: [{ exerciseId: "bench-press", reps: 9, weight: 65 }, { exerciseId: "row", reps: 10, weight: 50 }] },
];

describe("progressive overload auto-fill", () => {
  it("finds last logged set for the specific exercise (last set first, newest session first)", () => {
    expect(lastLoggedSet(history, "bench-press")).toMatchObject({ reps: 9, weight: 65 });
    expect(lastLoggedSet(history, "row")).toMatchObject({ reps: 10, weight: 50 });
    expect(lastLoggedSet(history, "squat")).toBeNull();
  });
  it("matches guideId too", () => {
    expect(lastLoggedSet(history, "x", "bench-press")).toMatchObject({ weight: 65 });
  });
  it("prefills weight + reps from last session; falls back otherwise", () => {
    expect(progressiveOverloadPrefill(history, "bench-press", undefined, { weight: 0, reps: 8 })).toEqual({ weight: 65, reps: 9 });
    expect(progressiveOverloadPrefill(history, "squat", undefined, { weight: 0, reps: 8 })).toEqual({ weight: 0, reps: 8 });
  });
  it("builds last-weight/last-reps maps", () => {
    const { lastWeights, lastReps } = lastSessionMaps(history);
    expect(lastWeights.get("bench-press")).toBe(65);
    expect(lastReps.get("bench-press")).toBe(9);
  });
});
