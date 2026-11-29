import type { ExerciseGuide, ExerciseLevel } from "./workouts";

export type ExerciseSort = "name" | "level" | "logged";
export type ExerciseFacet = "All" | ExerciseLevel | string;

export interface ExerciseBrowserFilter {
  search?: string;
  level?: string;
  muscle?: string;
  equipment?: string;
  category?: string;
  source?: string;
  savedOnly?: boolean;
  savedIds?: readonly string[];
  sort?: ExerciseSort;
  counts?: Readonly<Record<string, number>>;
}

export interface ExerciseFacets {
  levels: string[];
  muscles: string[];
  equipment: string[];
  categories: string[];
  sources: string[];
}

const normalize = (value: string) => value.toLowerCase().trim();

export const sourceLabel = (guide: ExerciseGuide) =>
  guide.source === "exercises-dataset"
    ? "Exercise dataset"
    : guide.source === "free-exercise-db"
      ? "Free exercise DB"
      : "Built-in guides";

/** Build filter option lists from the full catalogue, sorted and de-duplicated. */
export function exerciseFacets(guides: readonly ExerciseGuide[]): ExerciseFacets {
  const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return {
    levels: ["All", "Beginner", "Intermediate", "Advanced"],
    muscles: ["All", ...unique(guides.flatMap((g) => g.muscles))],
    equipment: ["All", ...unique(guides.map((g) => g.equipment))],
    categories: ["All", ...unique(guides.map((g) => g.category))],
    sources: ["All", ...unique(guides.map(sourceLabel))],
  };
}

/** Filter and sort the approved exercise catalogue for the browser UI. */
export function filterExercises(
  guides: readonly ExerciseGuide[],
  filter: ExerciseBrowserFilter = {},
): ExerciseGuide[] {
  const tokens = normalize(filter.search ?? "").split(/\s+/).filter(Boolean);
  const saved = new Set(filter.savedIds ?? []);
  const isAll = (value: string | undefined): value is undefined | "All" => !value || value === "All";

  const matches = guides.filter((guide) => {
    if (!isAll(filter.level) && guide.level !== filter.level) return false;
    if (!isAll(filter.muscle) && !guide.muscles.includes(filter.muscle as ExerciseGuide["muscles"][number])) return false;
    if (!isAll(filter.equipment) && normalize(guide.equipment) !== normalize(filter.equipment)) return false;
    if (!isAll(filter.category) && normalize(guide.category) !== normalize(filter.category)) return false;
    if (!isAll(filter.source) && normalize(sourceLabel(guide)) !== normalize(filter.source)) return false;
    if (filter.savedOnly && !saved.has(guide.id)) return false;

    if (tokens.length > 0) {
      const haystack = normalize(
        `${guide.name} ${guide.equipment} ${guide.category} ${guide.muscles.join(" ")} ${guide.instructions.join(" ")}`,
      );
      if (!tokens.every((token) => haystack.includes(token))) return false;
    }
    return true;
  });

  const counts = filter.counts ?? {};
  const levelRank: Record<string, number> = { Beginner: 0, Intermediate: 1, Advanced: 2 };
  const byName = (a: ExerciseGuide, b: ExerciseGuide) => a.name.localeCompare(b.name);

  return matches.sort((a, b) => {
    if (filter.sort === "logged") return (counts[b.id] ?? 0) - (counts[a.id] ?? 0) || byName(a, b);
    if (filter.sort === "level") return (levelRank[a.level] ?? 3) - (levelRank[b.level] ?? 3) || byName(a, b);
    return byName(a, b);
  });
}
