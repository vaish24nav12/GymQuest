import { describe, expect, it } from "vitest";
import exercises from "../data/exercises.json";
import { EXERCISE_DATASET, matchExercises, datasetExerciseToRoutineExercise } from "./routine-detail";

describe("local exercise dataset (src/data/exercises.json)", () => {
  it("is a non-empty array of exercises", () => {
    expect(Array.isArray(exercises)).toBe(true);
    expect(exercises.length).toBeGreaterThan(100);
  });
  it("every exercise has id, name, muscles, equipment, instructions", () => {
    for (const ex of EXERCISE_DATASET.slice(0, 50)) {
      expect(typeof ex.id).toBe("string");
      expect(typeof ex.name).toBe("string");
      expect((ex.muscles ?? ex.primaryMuscles ?? []).length).toBeGreaterThan(0);
      expect(typeof ex.equipment).toBe("string");
      expect(Array.isArray(ex.instructions)).toBe(true);
    }
  });
  it("exposes primary + secondary muscles", () => {
    const ex = EXERCISE_DATASET[0];
    expect(Array.isArray(ex.primaryMuscles)).toBe(true);
    expect(Array.isArray(ex.secondaryMuscles)).toBe(true);
  });
  it("exposes looping media fields", () => {
    const ex = EXERCISE_DATASET.find((e) => e.frames && e.frames.length > 0)!;
    expect(ex.frames!.length).toBeGreaterThanOrEqual(2);
    expect(ex.thumbnailUrl).toBeTruthy();
  });
  it("matches real exercises by muscle + equipment", () => {
    const chest = matchExercises({ muscles: ["Chest"], equipment: "Barbell" }, 5);
    expect(chest.length).toBeGreaterThan(0);
    const mapped = datasetExerciseToRoutineExercise(chest[0]);
    expect(mapped.name).toBeTruthy();
    expect(mapped.primaryMuscles?.length).toBeGreaterThan(0);
  });
});
