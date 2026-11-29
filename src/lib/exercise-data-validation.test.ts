import { describe, expect, it } from "vitest";
import { EXERCISE_GUIDES } from "./workouts";
import { filterExercises } from "./exercise-browser";
import { resolveExerciseMedia, findExercise } from "./exercise-media";

const VALID_LEVELS = new Set(["Beginner", "Intermediate", "Advanced"]);
const VALID_MUSCLES = new Set(["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Full body"]);

describe("exercise catalogue integrity", () => {
  it("has at least 2200 exercises", () => {
    expect(EXERCISE_GUIDES.length).toBeGreaterThanOrEqual(2200);
  });

  it("every exercise has a unique non-empty id", () => {
    const ids = EXERCISE_GUIDES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(typeof id === "string" && id.length > 0).toBe(true);
  });

  it("every exercise has a non-empty name", () => {
    for (const e of EXERCISE_GUIDES) expect(typeof e.name === "string" && e.name.trim().length > 0).toBe(true);
  });

  it("every exercise has a valid level", () => {
    for (const e of EXERCISE_GUIDES) expect(VALID_LEVELS.has(e.level)).toBe(true);
  });

  it("every exercise has at least one muscle", () => {
    for (const e of EXERCISE_GUIDES) expect((e.muscles ?? []).length).toBeGreaterThan(0);
  });

  it("every muscle is a known MuscleGroup", () => {
    for (const e of EXERCISE_GUIDES) for (const m of e.muscles) expect(VALID_MUSCLES.has(m)).toBe(true);
  });

  it("every exercise has instructions as an array (may be empty in source)", () => {
    for (const e of EXERCISE_GUIDES) expect(Array.isArray(e.instructions)).toBe(true);
  });

  it("every exercise has equipment string", () => {
    for (const e of EXERCISE_GUIDES) expect(typeof e.equipment === "string" && e.equipment.length > 0).toBe(true);
  });

  it("every exercise has safety and tip", () => {
    for (const e of EXERCISE_GUIDES) {
      expect(typeof e.safety === "string" && e.safety.length > 0).toBe(true);
      expect(typeof e.tip === "string" && e.tip.length > 0).toBe(true);
    }
  });

  it("media resolution never throws and reports hasMedia correctly", () => {
    for (const e of EXERCISE_GUIDES.slice(0, 200)) {
      const m = resolveExerciseMedia(e);
      expect(typeof m.hasMedia).toBe("boolean");
      if (m.hasMedia) expect(m.src).toBeTruthy();
    }
  });

  it("findExercise resolves by id and falls back", () => {
    const first = EXERCISE_GUIDES[0];
    expect(findExercise(first.id)?.id).toBe(first.id);
    expect(findExercise("does-not-exist-xyz")).toBeUndefined();
  });

  it("search filters return a subset", () => {
    const res = filterExercises(EXERCISE_GUIDES, { search: "squat" });
    expect(res.length).toBeGreaterThan(0);
    expect(res.length).toBeLessThanOrEqual(EXERCISE_GUIDES.length);
  });

  it("saved-only filter works with empty saved set", () => {
    const res = filterExercises(EXERCISE_GUIDES, { savedOnly: true, savedIds: [] });
    expect(res.length).toBe(0);
  });
});