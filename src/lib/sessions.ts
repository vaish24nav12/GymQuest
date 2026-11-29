/**
 * Follow-along sessions. Video demos are openly licensed CC BY 3.0 clips from
 * Wikimedia Commons by FitnessScape, converted to MP4 for reliable playback.
 * See VIDEO_ATTRIBUTION — the credit is shown in the player and on the hub.
 */

import type { MuscleGroup, PlanGoal } from "./workouts";

export type SessionLevel = "Beginner" | "Intermediate" | "Advanced" | "All levels";

export interface FollowExercise {
  id: string;
  name: string;
  muscles: string[];
  video: string;
  poster: string;
  durationSeconds: number;
  restSeconds: number;
  sets: number;
  reps: number;
  guideId?: string;
  cue: string;
  /** Barbell/dumbbell work gets a load stepper; bodyweight work logs 0 kg. */
  loaded: boolean;
}

export interface FollowSession {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  focus: string;
  focusKeys: MuscleGroup[];
  level: SessionLevel;
  minutes: number;
  kcal: number;
  equipment: string;
  intensity: "Low" | "Moderate" | "High";
  accent: "signal" | "ember" | "mint";
  goalFit: PlanGoal[];
  exercises: FollowExercise[];
}

export const VIDEO_ATTRIBUTION = {
  author: "FitnessScape",
  license: "CC BY 3.0",
  source: "Wikimedia Commons",
  url: "https://commons.wikimedia.org/wiki/Category:Videos_of_people_demonstrating_strength_training_exercises",
};

function ex(
  id: string, name: string, muscles: string[], guideId?: string,
  cue = "Move with control. Stop if anything hurts.", durationSeconds = 30, restSeconds = 30,
  loaded = true,
): FollowExercise {
  return {
    id, name, muscles, guideId, cue, durationSeconds, restSeconds, loaded,
    sets: 2, reps: 10,
    video: `/videos/${id}.mp4`,
    poster: `/videos/${id}.jpg`,
  };
}

const SQUAT = ex("squat", "Squat", ["Legs", "Core"], "goblet-squat", "Sit back, keep heels down, drive up tall.");
const BENCH = ex("bench-press", "Bench Press", ["Chest", "Arms"], "bench-press", "Lower with control, press without locking out.");
const ROW = ex("row", "Bent-over Row", ["Back", "Arms"], "row", "Lead with the elbow, keep your back flat.");
const PRESS = ex("shoulder-press", "Shoulder Press", ["Shoulders", "Arms"], "ohp", "Brace your core. Press in a straight line.");
const DEADLIFT = ex("deadlift", "Deadlift", ["Back", "Legs"], "deadlift", "Neutral spine. Push the floor away.");
const PULLUP = ex("pull-ups", "Pull-ups", ["Back", "Arms"], undefined, "Use a band or assisted variation if needed.", 30, 45, false);
const LEGRAISE = ex("leg-raises", "Leg Raises", ["Core"], "plank", "Control the lowering; don't swing.", 25, 25, false);
const CRUNCH = ex("hanging-crunches", "Hanging Crunches", ["Core"], undefined, "Slow and small. Skip if your shoulders complain.", 25, 25, false);

export const FOLLOW_EXERCISES: FollowExercise[] = [SQUAT, BENCH, ROW, PRESS, DEADLIFT, PULLUP, LEGRAISE, CRUNCH];

export const FOLLOW_SESSIONS: FollowSession[] = [
  {
    id: "full-body-foundations",
    title: "Full Body Foundations",
    subtitle: "Learn the pattern, then add load.",
    description: "The four lifts everything else is built on, coached rep by rep with a work and rest clock.",
    focus: "Full body",
    focusKeys: ["Full body"],
    level: "Beginner",
    minutes: 9,
    kcal: 72,
    equipment: "Barbell + bench",
    intensity: "Moderate",
    accent: "signal",
    goalFit: ["strength", "muscle"],
    exercises: [SQUAT, BENCH, ROW, LEGRAISE],
  },
  {
    id: "upper-body-strength",
    title: "Upper Body Strength",
    subtitle: "Press, pull and repeat.",
    description: "A push-pull pairing that hits chest, back, shoulders and arms in one focused block.",
    focus: "Chest · Back · Arms",
    focusKeys: ["Chest", "Back", "Arms", "Shoulders"],
    level: "Intermediate",
    minutes: 11,
    kcal: 92,
    equipment: "Barbell + pull-up bar",
    intensity: "High",
    accent: "ember",
    goalFit: ["muscle", "strength"],
    exercises: [BENCH, ROW, PRESS, PULLUP],
  },
  {
    id: "lower-body-core",
    title: "Lower Body & Core",
    subtitle: "Build from the ground up.",
    description: "Hinge, squat and brace. Legs and trunk trained together so the strength carries over.",
    focus: "Legs · Core",
    focusKeys: ["Legs", "Core"],
    level: "All levels",
    minutes: 10,
    kcal: 88,
    equipment: "Barbell",
    intensity: "Moderate",
    accent: "mint",
    goalFit: ["strength", "conditioning"],
    exercises: [SQUAT, DEADLIFT, LEGRAISE, CRUNCH],
  },
  {
    id: "quick-core",
    title: "Quick Core",
    subtitle: "Two moves, no equipment, no excuses.",
    description: "A five-minute trunk finisher you can run anywhere. Slow reps beat swinging ones.",
    focus: "Core",
    focusKeys: ["Core"],
    level: "Beginner",
    minutes: 5,
    kcal: 38,
    equipment: "No equipment",
    intensity: "Low",
    accent: "signal",
    goalFit: ["conditioning"],
    exercises: [LEGRAISE, CRUNCH],
  },
  {
    id: "strength-day-two",
    title: "Strength Day Two",
    subtitle: "The big lifts, guided rep by rep.",
    description: "Deadlift and press lead the session, with rowing and pull-ups to finish the back.",
    focus: "Full body",
    focusKeys: ["Full body"],
    level: "Intermediate",
    minutes: 12,
    kcal: 100,
    equipment: "Barbell + pull-up bar",
    intensity: "High",
    accent: "ember",
    goalFit: ["strength", "muscle"],
    exercises: [DEADLIFT, PRESS, ROW, PULLUP],
  },
  {
    id: "push-power",
    title: "Push Power",
    subtitle: "Chest, shoulders, triceps. Done.",
    description: "A pressing block for upper-body size, with the bench as the anchor lift.",
    focus: "Chest · Shoulders · Arms",
    focusKeys: ["Chest", "Shoulders", "Arms"],
    level: "Intermediate",
    minutes: 10,
    kcal: 86,
    equipment: "Dumbbells + bench",
    intensity: "Moderate",
    accent: "signal",
    goalFit: ["muscle"],
    exercises: [BENCH, PRESS, PULLUP],
  },
  {
    id: "pull-and-posture",
    title: "Pull & Posture",
    subtitle: "Open the chest, own the back.",
    description: "Rowing and pulling work for a stronger back and a posture that holds up at a desk.",
    focus: "Back · Arms · Core",
    focusKeys: ["Back", "Arms", "Core"],
    level: "All levels",
    minutes: 9,
    kcal: 74,
    equipment: "Pull-up bar",
    intensity: "Moderate",
    accent: "mint",
    goalFit: ["muscle", "strength"],
    exercises: [ROW, PULLUP, CRUNCH],
  },
  {
    id: "leg-day-basics",
    title: "Leg Day Basics",
    subtitle: "Quads, glutes, hamstrings.",
    description: "Squat and hinge patterns with a core finisher. The session that pays you back everywhere.",
    focus: "Legs · Core",
    focusKeys: ["Legs", "Core"],
    level: "Beginner",
    minutes: 11,
    kcal: 94,
    equipment: "Barbell",
    intensity: "Moderate",
    accent: "ember",
    goalFit: ["strength", "muscle"],
    exercises: [SQUAT, DEADLIFT, LEGRAISE],
  },
  {
    id: "core-and-conditioning",
    title: "Core & Conditioning",
    subtitle: "Six minutes, three moves, no kit.",
    description: "A short circuit that keeps the heart rate up while the trunk does the work.",
    focus: "Core · Full body",
    focusKeys: ["Core", "Full body"],
    level: "All levels",
    minutes: 6,
    kcal: 52,
    equipment: "No equipment",
    intensity: "Low",
    accent: "signal",
    goalFit: ["conditioning"],
    exercises: [LEGRAISE, CRUNCH, SQUAT],
  },
  {
    id: "total-strength",
    title: "Total Strength",
    subtitle: "The full test. Four lifts, no filler.",
    description: "Deadlift, bench, squat and pull-up back to back. Bring your logged numbers and beat them.",
    focus: "Full body",
    focusKeys: ["Full body"],
    level: "Advanced",
    minutes: 14,
    kcal: 120,
    equipment: "Full gym",
    intensity: "High",
    accent: "ember",
    goalFit: ["strength"],
    exercises: [DEADLIFT, BENCH, SQUAT, PULLUP],
  },
];

export function getFollowSession(id: string | null | undefined) {
  return FOLLOW_SESSIONS.find((session) => session.id === id) ?? FOLLOW_SESSIONS[0];
}

export const exerciseById = (id: string) => FOLLOW_EXERCISES.find((item) => item.id === id);

export const sessionTotalSets = (session: FollowSession) =>
  session.exercises.reduce((total, exercise) => total + exercise.sets, 0);

export const sessionWorkSeconds = (session: FollowSession) =>
  session.exercises.reduce(
    (total, exercise) => total + exercise.durationSeconds * exercise.sets + exercise.restSeconds * (exercise.sets - 1),
    0,
  );

/** Deterministic session of the day, so the hero changes at midnight but not on every render. */
export function sessionOfTheDay(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return FOLLOW_SESSIONS[day % FOLLOW_SESSIONS.length];
}

/** Sessions that match the trainee's goal, keeping the library order stable. */
export function recommendedSessions(goal: PlanGoal, limit = 3) {
  const scored = FOLLOW_SESSIONS.map((session, index) => ({
    session,
    score: (session.goalFit.includes(goal) ? 2 : 0) + (session.level === "All levels" ? 1 : 0),
    index,
  }));
  return scored
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.session);
}

export function sessionsForFocus(focus: string) {
  if (focus === "All") return FOLLOW_SESSIONS;
  if (focus === "Full body") return FOLLOW_SESSIONS.filter((session) => session.focusKeys.includes("Full body"));
  return FOLLOW_SESSIONS.filter((session) => session.focusKeys.includes(focus as MuscleGroup));
}
