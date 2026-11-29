import type { ExerciseGuide } from "./workouts";
import exerciseData from "../data/exercises.json";

/** Combined external datasets. Uses the richer catalogue (primary/secondary muscles, frames, video). */
export const EXTERNAL_EXERCISE_GUIDES = exerciseData as ExerciseGuide[];
