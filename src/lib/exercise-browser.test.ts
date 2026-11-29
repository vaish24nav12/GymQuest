import { describe, expect, it } from "vitest";
import { EXERCISE_GUIDES } from "./workouts";
import { exerciseFacets, filterExercises, sourceLabel } from "./exercise-browser";

describe("exercise browser", () => {
  it("exposes the full approved catalogue", () => {
    expect(EXERCISE_GUIDES.length).toBeGreaterThanOrEqual(2200);
    expect(filterExercises(EXERCISE_GUIDES).length).toBe(EXERCISE_GUIDES.length);
  });

  it("builds facets from the catalogue", () => {
    const facets = exerciseFacets(EXERCISE_GUIDES);
    expect(facets.levels).toEqual(["All", "Beginner", "Intermediate", "Advanced"]);
    expect(facets.muscles).toContain("Chest");
    expect(facets.equipment.length).toBeGreaterThan(10);
    expect(facets.sources).toContain("Free exercise DB");
    expect(facets.sources).toContain("Exercise dataset");
  });

  it("filters by muscle, level, equipment and source", () => {
    const byMuscle = filterExercises(EXERCISE_GUIDES, { muscle: "Chest" });
    expect(byMuscle.length).toBeGreaterThan(0);
    expect(byMuscle.every((g) => g.muscles.includes("Chest"))).toBe(true);

    const byLevel = filterExercises(EXERCISE_GUIDES, { level: "Advanced" });
    expect(byLevel.every((g) => g.level === "Advanced")).toBe(true);

    const byEquipment = filterExercises(EXERCISE_GUIDES, { equipment: "Bodyweight" });
    expect(byEquipment.every((g) => g.equipment.toLowerCase() === "bodyweight")).toBe(true);

    const bySource = filterExercises(EXERCISE_GUIDES, { source: "Free exercise DB" });
    expect(bySource.every((g) => sourceLabel(g) === "Free exercise DB")).toBe(true);
  });

  it("matches every search token across name, muscle, equipment and instructions", () => {
    const result = filterExercises(EXERCISE_GUIDES, { search: "dumbbell chest" });
    expect(result.length).toBeGreaterThan(0);
    const first = result[0];
    const haystack = `${first.name} ${first.equipment} ${first.category} ${first.muscles.join(" ")} ${first.instructions.join(" ")}`.toLowerCase();
    expect(haystack).toContain("dumbbell");
    expect(haystack).toContain("chest");
  });

  it("filters saved exercises only", () => {
    const target = EXERCISE_GUIDES[42];
    const result = filterExercises(EXERCISE_GUIDES, { savedOnly: true, savedIds: [target.id] });
    expect(result).toEqual([target]);
  });

  it("sorts by name, level and logged count", () => {
    const byName = filterExercises(EXERCISE_GUIDES, { sort: "name" });
    expect(byName[0].name.localeCompare(byName[1].name)).toBeLessThanOrEqual(0);

    const byLevel = filterExercises(EXERCISE_GUIDES, { sort: "level" });
    expect(byLevel[0].level).toBe("Beginner");

    const target = EXERCISE_GUIDES[10];
    const byLogged = filterExercises(EXERCISE_GUIDES, { sort: "logged", counts: { [target.id]: 99 } });
    expect(byLogged[0].id).toBe(target.id);
  });
});
