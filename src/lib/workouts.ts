export type MuscleGroup = "Chest" | "Back" | "Shoulders" | "Arms" | "Legs" | "Core" | "Full body";
export type ExerciseLevel = "Beginner" | "Intermediate" | "Advanced";
export type PlanGoal = "strength" | "muscle" | "conditioning";

export interface ExerciseGuide {
  id: string;
  name: string;
  category: string;
  muscles: MuscleGroup[];
  level: ExerciseLevel;
  equipment: string;
  instructions: string[];
  safety: string;
  tip: string;
  image?: string;
  source?: string;
  attribution?: string;
  instructionsByLanguage?: Record<string, string[]>;
  // Richer media / technique fields (may be absent)
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
  thumbnailUrl?: string | null;
  mediaGifUrl?: string | null;
  frames?: string[];
  videoUrl?: string | null;
  commonMistakes?: string[];
  variations?: string[];
  alternatives?: string[];
  movementPattern?: string;
}

import { EXTERNAL_EXERCISE_GUIDES } from "./exercise-data";

export interface WorkoutSet {
  id: string;
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  reps: number;
  weight: number;
  restSeconds: number;
  completedAt: string;
}

export interface WorkoutSession {
  id: string;
  startedAt: string;
  endedAt: string;
  planId?: string;
  planName?: string;
  sets: WorkoutSet[];
  note?: string;
  /** Server revision timestamp used for conflict resolution. */
  updatedAt?: string;
}

export interface PlanDay {
  name: string;
  exercises: { exerciseId: string; sets: number; reps: number; restSeconds: number }[];
}

export interface WorkoutPlan {
  id: string;
  name: string;
  goal: PlanGoal;
  days: PlanDay[];
  custom?: boolean;
  createdAt: string;
  /** Server revision timestamp used for conflict resolution. */
  updatedAt?: string;
}

export const EXERCISE_GUIDES: ExerciseGuide[] = [
  {
    id: "goblet-squat", name: "Goblet Squat", category: "Strength learning", muscles: ["Legs", "Core"],
    level: "Beginner", equipment: "Dumbbell", instructions: ["Hold a dumbbell at chest height", "Sit hips back and down", "Keep heels grounded", "Drive up tall"],
    safety: "Stop if you feel pain. Use a lighter weight or bodyweight.", tip: "Brace your core before each rep.",
  },
  {
    id: "bench-press", name: "Dumbbell Bench Press", category: "Strength learning", muscles: ["Chest", "Arms", "Shoulders"],
    level: "Intermediate", equipment: "Dumbbells + bench", instructions: ["Lie back with dumbbells over chest", "Lower with control", "Press up without locking elbows"],
    safety: "Use a spotter or safety pins when lifting heavy.", tip: "Control the lowering phase.",
  },
  {
    id: "row", name: "Supported Dumbbell Row", category: "Strength learning", muscles: ["Back", "Arms"],
    level: "Beginner", equipment: "Dumbbell + bench", instructions: ["Support one hand on a bench", "Pull the dumbbell to your ribs", "Lower slowly"],
    safety: "Keep your back flat; do not jerk the weight.", tip: "Lead with your elbow.",
  },
  {
    id: "ohp", name: "Standing Overhead Press", category: "Strength learning", muscles: ["Shoulders", "Arms", "Core"],
    level: "Intermediate", equipment: "Dumbbells or barbell", instructions: ["Brace your core", "Press overhead in a straight line", "Lower under control"],
    safety: "Avoid arching your lower back.", tip: "Exhale as you press.",
  },
  {
    id: "deadlift", name: "Conventional Deadlift", category: "Strength learning", muscles: ["Back", "Legs", "Core"],
    level: "Advanced", equipment: "Barbell", instructions: ["Set feet under hips", "Hinge and grip the bar", "Drive through the floor", "Stand tall"],
    safety: "Neutral spine; stop if your back rounds.", tip: "Think 'push the floor away'.",
  },
  {
    id: "plank", name: "Plank", category: "Core", muscles: ["Core"], level: "Beginner", equipment: "None",
    instructions: ["Forearms under shoulders", "Body in a straight line", "Brace core and breathe"], safety: "Drop to your knees if needed.", tip: "Quality over duration.",
  },
  {
    id: "lunge", name: "Walking Lunge", category: "Mobility", muscles: ["Legs", "Core"], level: "Beginner", equipment: "None",
    instructions: ["Step forward", "Lower both knees toward the floor", "Push back up and alternate"], safety: "Shorten the step if your knee complains.", tip: "Keep torso tall.",
  },
  {
    id: "curl", name: "Dumbbell Curl", category: "Strength learning", muscles: ["Arms"], level: "Beginner", equipment: "Dumbbells",
    instructions: ["Palms forward", "Curl without swinging", "Lower slowly"], safety: "Avoid leaning back.", tip: "Keep elbows close to ribs.",
  },
  ...EXTERNAL_EXERCISE_GUIDES,
];

export const PREBUILT_PLANS: WorkoutPlan[] = [
  {
    id: "strength-foundation", name: "Strength Foundation", goal: "strength", createdAt: "2026-01-01T00:00:00.000Z",
    days: [
      { name: "Full body A", exercises: [
        { exerciseId: "goblet-squat", sets: 3, reps: 8, restSeconds: 90 },
        { exerciseId: "row", sets: 3, reps: 10, restSeconds: 90 },
        { exerciseId: "bench-press", sets: 3, reps: 8, restSeconds: 90 },
      ] },
      { name: "Full body B", exercises: [
        { exerciseId: "deadlift", sets: 3, reps: 5, restSeconds: 120 },
        { exerciseId: "ohp", sets: 3, reps: 8, restSeconds: 90 },
        { exerciseId: "plank", sets: 3, reps: 30, restSeconds: 60 },
      ] },
    ],
  },
  {
    id: "muscle-builder", name: "Muscle Builder", goal: "muscle", createdAt: "2026-01-01T00:00:00.000Z",
    days: [
      { name: "Upper", exercises: [
        { exerciseId: "bench-press", sets: 4, reps: 8, restSeconds: 90 },
        { exerciseId: "row", sets: 4, reps: 10, restSeconds: 90 },
        { exerciseId: "ohp", sets: 3, reps: 10, restSeconds: 75 },
        { exerciseId: "curl", sets: 3, reps: 12, restSeconds: 60 },
      ] },
      { name: "Lower", exercises: [
        { exerciseId: "goblet-squat", sets: 4, reps: 10, restSeconds: 90 },
        { exerciseId: "lunge", sets: 3, reps: 12, restSeconds: 75 },
        { exerciseId: "plank", sets: 3, reps: 45, restSeconds: 60 },
      ] },
    ],
  },
  {
    id: "conditioning", name: "Conditioning Circuit", goal: "conditioning", createdAt: "2026-01-01T00:00:00.000Z",
    days: [
      { name: "Circuit", exercises: [
        { exerciseId: "goblet-squat", sets: 3, reps: 12, restSeconds: 45 },
        { exerciseId: "lunge", sets: 3, reps: 12, restSeconds: 45 },
        { exerciseId: "row", sets: 3, reps: 12, restSeconds: 45 },
        { exerciseId: "plank", sets: 3, reps: 40, restSeconds: 45 },
      ] },
    ],
  },
];

export function lastSetFor(sessions: WorkoutSession[], exerciseId: string) {
  for (const session of sessions) {
    for (let i = session.sets.length - 1; i >= 0; i--) {
      if (session.sets[i].exerciseId === exerciseId) return session.sets[i];
    }
  }
  return null;
}

export function suggestNext(last: WorkoutSet | null, increment = 2.5) {
  if (!last) return { reps: 8, weight: 0, note: "Start light and learn the movement." };
  const weight = Math.round((last.weight + increment) * 2) / 2;
  return { reps: last.reps, weight, note: `Last time: ${last.reps} reps × ${last.weight} kg. Add ${increment} kg when reps are solid.` };
}

// --- Training analytics (workout-first progression) ---

export const MUSCLE_GROUPS: MuscleGroup[] = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Full body"];

/** Epley estimate. Bodyweight holds (weight 0) return 0. */
export function estimate1RM(weight: number, reps: number) {
  if (weight <= 0 || reps <= 0) return 0;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  weight: number;
  reps: number;
  estimate: number;
  date: string;
}

/** Best estimated 1RM per exercise, strongest first. */
export function personalRecords(sessions: WorkoutSession[]): PersonalRecord[] {
  const best = new Map<string, PersonalRecord>();
  for (const session of sessions) {
    for (const set of session.sets) {
      const estimate = estimate1RM(set.weight, set.reps);
      const current = best.get(set.exerciseId);
      if (!current || estimate > current.estimate) {
        best.set(set.exerciseId, {
          exerciseId: set.exerciseId,
          exerciseName: set.exerciseName,
          weight: set.weight,
          reps: set.reps,
          estimate,
          date: set.completedAt,
        });
      }
    }
  }
  return [...best.values()].filter((r) => r.estimate > 0).sort((a, b) => b.estimate - a.estimate);
}

export interface WeekVolume {
  key: string;
  label: string;
  total: number;
  sets: number;
  byMuscle: Record<MuscleGroup, number>;
}

const emptyMuscles = (): Record<MuscleGroup, number> => ({
  Chest: 0, Back: 0, Shoulders: 0, Arms: 0, Legs: 0, Core: 0, "Full body": 0,
});

function mondayKey(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Weekly tonnage and sets per muscle group for the last `weeks` weeks. */
export function weeklyVolume(sessions: WorkoutSession[], weeks = 4): WeekVolume[] {
  const buckets = new Map<string, WeekVolume>();
  const now = new Date();
  for (let i = weeks - 1; i >= 0; i--) {
    const monday = new Date(now);
    monday.setDate(now.getDate() - i * 7);
    const key = mondayKey(monday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    buckets.set(key, {
      key,
      label: `${monday.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${sunday.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
      total: 0,
      sets: 0,
      byMuscle: emptyMuscles(),
    });
  }
  for (const session of sessions) {
    const bucket = buckets.get(mondayKey(new Date(session.startedAt)));
    if (!bucket) continue;
    for (const set of session.sets) {
      bucket.total += set.weight * set.reps;
      bucket.sets += 1;
      const guide = EXERCISE_GUIDES.find((g) => g.id === set.exerciseId);
      for (const muscle of guide?.muscles ?? []) bucket.byMuscle[muscle] += 1;
    }
  }
  return [...buckets.values()];
}

export interface HistoryPoint {
  date: string;
  weight: number;
  reps: number;
  estimate: number;
}

/** Chronological sets for one exercise — the graph behind "beat last time". */
export function exerciseHistory(sessions: WorkoutSession[], exerciseId: string): HistoryPoint[] {
  return sessions
    .flatMap((s) => s.sets.filter((set) => set.exerciseId === exerciseId).map((set) => ({
      date: set.completedAt.slice(0, 10),
      weight: set.weight,
      reps: set.reps,
      estimate: estimate1RM(set.weight, set.reps),
    })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Consecutive training days ending today or yesterday. */
export function trainingStreak(sessions: WorkoutSession[]): number {
  const days = new Set(sessions.map((s) => s.startedAt.slice(0, 10)));
  const cursor = new Date();
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
