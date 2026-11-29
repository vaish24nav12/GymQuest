import { describe, expect, it } from "vitest";
import {
  adjustExerciseDuration,
  adjustExerciseReps,
  resolveRoutine,
  routineTotalDurationSeconds,
  type RoutineDetail,
  type RoutineExercise,
} from "./routine-detail";

const exercise: RoutineExercise = {
  id: "bench-press",
  name: "Bench Press",
  durationSeconds: 30,
  reps: 10,
  sets: 2,
  restSeconds: 30,
  muscles: ["Chest", "Shoulders"],
  instructions: ["Lower with control", "Press without locking out"],
  safety: "Stop if anything hurts.",
  tip: "Control the lowering phase.",
  equipment: "Barbell + bench",
  category: "Strength learning",
  level: "Intermediate",
};

const routine: RoutineDetail = {
  slug: "full-body-foundations",
  title: "Full Body Foundations",
  totalDurationSeconds: 120,
  exerciseCount: 1,
  source: "follow-session",
  sourceId: "full-body-foundations",
  sessionId: "full-body-foundations",
  exercises: [exercise],
};

describe("resolveRoutine", () => {
  it("resolves a follow-along session slug into routine detail data", () => {
    const resolved = resolveRoutine("full-body-foundations");
    expect(resolved?.title).toBe("Full Body Foundations");
    expect(resolved?.exercises.length).toBeGreaterThan(0);
  });

  it("resolves reference body-focus and warm-up routines", () => {
    expect(resolveRoutine("abs")?.title.toLowerCase()).toContain("abs");
    expect(resolveRoutine("butt-beginner")?.title).toBe("Butt Beginner");
    expect(resolveRoutine("lower-back-pain-relief")?.title).toBe("Lower Back Pain Relief");
  });

  it("resolves challenge days", () => {
    const day1 = resolveRoutine("28-days-calisthenics-day-1");
    const day2 = resolveRoutine("28-days-calisthenics-day-2");
    expect(day1?.title).toContain("Day 1");
    expect(day2?.title).toContain("Day 2");
  });

  it("returns null for unknown slugs", () => {
    expect(resolveRoutine("not-a-routine")).toBeNull();
  });
});

describe("duration editing", () => {
  it("adjusts exercise duration by +/-5s with a 5s minimum", () => {
    expect(adjustExerciseDuration(routine, "bench-press", 5).exercises[0].durationSeconds).toBe(35);
    expect(adjustExerciseDuration(routine, "bench-press", -5).exercises[0].durationSeconds).toBe(25);
    expect(adjustExerciseDuration(routine, "bench-press", -999).exercises[0].durationSeconds).toBe(5);
  });

  it("adjusts reps with a 1-rep minimum", () => {
    expect(adjustExerciseReps(routine, "bench-press", 1).exercises[0].reps).toBe(11);
    expect(adjustExerciseReps(routine, "bench-press", -1).exercises[0].reps).toBe(9);
    expect(adjustExerciseReps(routine, "bench-press", -999).exercises[0].reps).toBe(1);
  });

  it("recalculates total estimated duration", () => {
    const edited = adjustExerciseDuration(routine, "bench-press", 5);
    expect(routineTotalDurationSeconds(edited)).toBe(100); // 2 sets * 35s work + 30s inter-set rest
  });
});
