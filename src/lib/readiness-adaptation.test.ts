import { describe, expect, it } from "vitest";
import { adaptRoutineForReadiness, type RoutineDetail } from "./routine-detail";

const routine: RoutineDetail = {
  slug: "x", title: "X", totalDurationSeconds: 120, exerciseCount: 1, source: "follow-session", sourceId: "x", sessionId: "x",
  exercises: [{ id: "squat", name: "Squat", durationSeconds: 30, reps: 10, sets: 3, restSeconds: 30, muscles: ["Legs"], instructions: [], safety: "", tip: "", equipment: "", category: "", level: "" }],
};

describe("readiness-aware adaptation", () => {
  it("no change when readiness is high", () => { expect(adaptRoutineForReadiness(routine, { score: 90 }).applied).toBe(false); });
  it("scales volume down + suggests mobility when readiness is low", () => {
    const a = adaptRoutineForReadiness(routine, { score: 45, restRecommended: true });
    expect(a.applied).toBe(true);
    expect(a.mobilitySuggested).toBe(true);
    expect(a.routine.exercises[0].sets).toBeLessThan(3);
    expect(a.adjustments.join(" ")).toMatch(/mobility/i);
  });
  it("moderate readiness scales to 80%", () => { expect(adaptRoutineForReadiness(routine, { score: 70 }).volumeScale).toBe(0.8); });
});
