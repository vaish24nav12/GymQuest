import { EXERCISE_GUIDES, PREBUILT_PLANS, type ExerciseGuide, type PlanGoal, type WorkoutPlan } from "./workouts";
import { FOLLOW_EXERCISES, FOLLOW_SESSIONS, type FollowSession } from "./sessions";
import { BODY_FOCUS_OPTIONS, CHALLENGE_PLANS, WARMUPS } from "./reference";
import exerciseDataset from "../data/exercises.json";

/** Real exercise dataset (src/data/exercises.json). */
export interface DatasetExercise {
  id: string; name: string; category?: string; muscles?: string[];
  primaryMuscles?: string[]; secondaryMuscles?: string[]; equipment?: string;
  level?: string; instructions?: string[]; safety?: string; tip?: string;
  image?: string; thumbnailUrl?: string | null; mediaGifUrl?: string | null;
  gifUrl?: string | null; videoUrl?: string | null; frames?: string[];
  source?: string; attribution?: string;
}
export const EXERCISE_DATASET: DatasetExercise[] = exerciseDataset as DatasetExercise[];

export interface ExerciseMatch { muscle?: string; muscles?: string[]; equipment?: string; nameIncludes?: string; level?: string; }

/** Match real dataset exercises by target muscles + equipment. */
export function matchExercises(filter: ExerciseMatch, limit = 8): DatasetExercise[] {
  const wanted = new Set((filter.muscles ?? (filter.muscle ? [filter.muscle] : [])).map((m) => m.toLowerCase()));
  const eq = filter.equipment?.toLowerCase();
  const name = filter.nameIncludes?.toLowerCase();
  const scored = EXERCISE_DATASET.map((ex) => {
    const exMuscles = [...(ex.muscles ?? []), ...(ex.primaryMuscles ?? []), ...(ex.secondaryMuscles ?? [])].map((m) => m.toLowerCase());
    let score = 0;
    for (const w of wanted) if (exMuscles.some((m) => m.includes(w) || w.includes(m))) score += 2;
    if (ex.primaryMuscles?.some((m) => wanted.has(m.toLowerCase()))) score += 1;
    if (eq && ex.equipment?.toLowerCase().includes(eq)) score += 1;
    if (name && ex.name.toLowerCase().includes(name)) score += 3;
    if (filter.level && ex.level?.toLowerCase() === filter.level.toLowerCase()) score += 1;
    return { ex, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.ex);
}

export function datasetExerciseToRoutineExercise(ex: DatasetExercise, overrides: Partial<RoutineExercise> = {}): RoutineExercise {
  const primary = ex.primaryMuscles ?? ex.muscles?.slice(0, 1) ?? ["Full body"];
  const secondary = ex.secondaryMuscles ?? ex.muscles?.slice(1) ?? [];
  return {
    id: ex.id, name: ex.name, durationSeconds: 30, reps: 10, sets: 1, restSeconds: 30,
    muscles: [...primary, ...secondary], instructions: ex.instructions ?? [], safety: ex.safety ?? "Stop if anything hurts.",
    tip: ex.tip ?? "Move with control.", equipment: ex.equipment ?? "Bodyweight", category: ex.category ?? "Strength",
    level: ex.level ?? "Beginner", guideId: ex.id,
    video: ex.videoUrl ?? undefined,
    poster: ex.thumbnailUrl ?? ex.image ?? undefined,
    // looping media: GIF if present, else two-frame start/end flip
    gifUrl: ex.gifUrl ?? ex.mediaGifUrl ?? undefined, frames: ex.frames ?? [],
    primaryMuscles: primary, secondaryMuscles: secondary,
    ...overrides,
  } as RoutineExercise;
}

export type RoutineSource = "follow-session" | "plan-day" | "challenge" | "body-focus" | "just-for-you";

export interface RoutineExercise {
  id: string; name: string; durationSeconds: number; reps: number; sets: number; restSeconds: number;
  muscles: string[]; instructions: string[]; safety: string; tip: string; equipment: string; category: string;
  level: string; video?: string; poster?: string; guideId?: string;
  // strict media + metadata
  gifUrl?: string; frames?: string[]; mediaGifUrl?: string;
  primaryMuscles?: string[]; secondaryMuscles?: string[];
}

export interface RoutineDetail {
  slug: string; title: string; totalDurationSeconds: number; exerciseCount: number; source: RoutineSource;
  sourceId: string; sessionId: string; exercises: RoutineExercise[]; description?: string; focus?: string;
}

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const guideFor = (id: string | undefined) => EXERCISE_GUIDES.find((guide) => guide.id === id) ?? EXERCISE_GUIDES.find((guide) => guide.id === id?.replace(/^fed-|^ed-/, ""));

function baseExercise(id: string, name: string, overrides: Partial<RoutineExercise> = {}): RoutineExercise {
  const guide = guideFor(id);
  return {
    id,
    name,
    durationSeconds: 30,
    reps: 10,
    sets: 1,
    restSeconds: 30,
    muscles: guide?.muscles ?? ["Full body"],
    instructions: guide?.instructions ?? ["Move with control.", "Stop if anything hurts."],
    safety: guide?.safety ?? "Stop if anything hurts.",
    tip: guide?.tip ?? "Move with control.",
    equipment: guide?.equipment ?? "None",
    category: guide?.category ?? "Strength",
    level: guide?.level ?? "Beginner",
    guideId: id,
    ...overrides,
  };
}

function fromFollowSession(session: FollowSession, slug = session.id): RoutineDetail {
  const exercises: RoutineExercise[] = session.exercises.map((exercise) => {
    const guide = guideFor(exercise.guideId ?? exercise.id);
    return {
      id: exercise.id,
      name: exercise.name,
      durationSeconds: exercise.durationSeconds,
      reps: exercise.reps,
      sets: exercise.sets,
      restSeconds: exercise.restSeconds,
      muscles: exercise.muscles,
      instructions: guide?.instructions ?? [exercise.cue, "Stop if anything hurts."],
      safety: guide?.safety ?? "Stop if anything hurts.",
      tip: exercise.cue,
      equipment: guide?.equipment ?? session.equipment,
      category: guide?.category ?? session.focus,
      level: session.level,
      video: exercise.video,
      poster: exercise.poster,
      guideId: exercise.guideId ?? exercise.id,
    };
  });
  return withTotals({
    slug,
    title: session.title,
    source: "follow-session",
    sourceId: session.id,
    sessionId: session.id,
    description: session.description,
    focus: session.focus,
    exercises,
    totalDurationSeconds: 0,
    exerciseCount: exercises.length,
  });
}

function fromPlanDay(plan: WorkoutPlan, dayIndex: number, slug: string): RoutineDetail | null {
  const day = plan.days[dayIndex];
  if (!day) return null;
  const exercises = day.exercises.map((item) => {
    const guide = guideFor(item.exerciseId);
    return baseExercise(item.exerciseId, guide?.name ?? item.exerciseId, {
      reps: item.reps,
      sets: item.sets,
      restSeconds: item.restSeconds,
      durationSeconds: 30,
      muscles: guide?.muscles ?? ["Full body"],
      instructions: guide?.instructions ?? ["Move with control.", "Stop if anything hurts."],
      safety: guide?.safety ?? "Stop if anything hurts.",
      tip: guide?.tip ?? "Move with control.",
      equipment: guide?.equipment ?? "None",
      category: guide?.category ?? "Strength",
      level: guide?.level ?? "Intermediate",
      guideId: item.exerciseId,
    });
  });
  return withTotals({
    slug,
    title: `${plan.name} — ${day.name}`,
    source: "plan-day",
    sourceId: plan.id,
    sessionId: plan.id,
    description: `${plan.name}: ${day.name}`,
    focus: plan.goal,
    exercises,
    totalDurationSeconds: 0,
    exerciseCount: exercises.length,
  });
}

function challengeExercises(seed: string): RoutineExercise[] {
  // Map challenge days to real exercises from src/data/exercises.json (matching muscles/equipment + looping media).
  const dumbbell = seed === "get-ripped-with-dumbbell";
  const muscles = dumbbell ? ["Chest", "Back", "Shoulders", "Arms"] : ["Full body", "Legs", "Core", "Glutes", "Chest", "Back"];
  const equipment = dumbbell ? "Dumbbell" : undefined;
  const count = dumbbell ? 5 : 6;
  const matched = matchExercises({ muscles, equipment, level: "Beginner" }, count);
  if (matched.length) {
    return matched.slice(0, count).map((ex) => datasetExerciseToRoutineExercise(ex, { sets: 2, reps: 10, durationSeconds: 30, restSeconds: 30 }));
  }
  const ids = dumbbell ? ["bench-press", "row", "ohp", "curl", "plank"] : ["squat", "pull-ups", "leg-raises", "hanging-crunches", "shoulder-press", "deadlift"];
  return ids.map((id) => baseExercise(id, guideFor(id)?.name ?? id.replace(/-/g, " "), { sets: 2, reps: 10, durationSeconds: 30, restSeconds: 30 }));
}

function fromChallenge(slug: string): RoutineDetail | null {
  const match = /^(.*)-day-(\d+)$/.exec(slug);
  if (!match) return null;
  const plan = CHALLENGE_PLANS.find((item) => normalize(item.id) === normalize(match[1]));
  if (!plan) return null;
  const day = Math.max(1, Math.min(plan.totalDays, Number(match[2]) || 1));
  const exercises = challengeExercises(plan.id);
  return withTotals({
    slug,
    title: `${plan.title} — Day ${day}`,
    source: "challenge",
    sourceId: plan.id,
    sessionId: slug,
    description: `${plan.title}. Day ${day} of ${plan.totalDays}.`,
    focus: plan.kicker,
    exercises,
    totalDurationSeconds: 0,
    exerciseCount: exercises.length,
  });
}

function bodyFocusRoutine(slug: string): RoutineDetail | null {
  const option = BODY_FOCUS_OPTIONS.find((item) => item.id === slug || normalize(item.label) === normalize(slug));
  if (!option) return null;
  const key = slug === "abs" ? "core" : slug === "arm" ? "arms" : slug === "leg" ? "legs" : slug === "shoulder-back" ? "back" : slug;
  const exercises = slug === "butt-beginner"
    ? [
        baseExercise("goblet-squat", "Goblet Squat", { muscles: ["Legs", "Glutes"], sets: 2, reps: 12, durationSeconds: 30, restSeconds: 30, guideId: "goblet-squat" }),
        baseExercise("deadlift", "Conventional Deadlift", { muscles: ["Glutes", "Back", "Legs"], sets: 2, reps: 10, durationSeconds: 30, restSeconds: 30, guideId: "deadlift" }),
        baseExercise("lunge", "Walking Lunge", { muscles: ["Legs", "Glutes"], sets: 2, reps: 12, durationSeconds: 30, restSeconds: 30, guideId: "lunge" }),
      ]
    : FOLLOW_SESSIONS.filter((session) => session.focusKeys.some((k) => k.toLowerCase() === key || session.focus.toLowerCase().includes(key))).flatMap((session) => session.exercises).slice(0, 4).map((exercise) => {
        const guide = guideFor(exercise.guideId ?? exercise.id);
        return baseExercise(exercise.id, exercise.name, { sets: exercise.sets, reps: exercise.reps, durationSeconds: exercise.durationSeconds, restSeconds: exercise.restSeconds, muscles: exercise.muscles, instructions: guide?.instructions ?? [exercise.cue], safety: guide?.safety ?? "Stop if anything hurts.", tip: exercise.cue, equipment: guide?.equipment ?? "None", category: guide?.category ?? "Strength", level: "Beginner", guideId: exercise.guideId ?? exercise.id, video: exercise.video, poster: exercise.poster });
      });
  // Fall back to real dataset matches for this body focus.
  const datasetFallback = matchExercises({ muscles: [option.label], level: "Beginner" }, 4).map((ex) => datasetExerciseToRoutineExercise(ex, { sets: 2, durationSeconds: 30, restSeconds: 30 }));
  const finalExercises = exercises.length ? exercises : (datasetFallback.length ? datasetFallback : [baseExercise("goblet-squat", "Goblet Squat", { muscles: [option.label, "Full body"] })]);
  return withTotals({
    slug,
    title: option.label,
    source: "body-focus",
    sourceId: option.id,
    sessionId: slug,
    description: `${option.label} routine.`,
    focus: option.label,
    exercises: finalExercises,
    totalDurationSeconds: 0,
    exerciseCount: finalExercises.length,
  });
}

function justForYouRoutine(slug: string): RoutineDetail | null {
  const warmup = WARMUPS.find((item) => item.id === slug || normalize(item.title) === normalize(slug));
  if (!warmup) return null;
  const exercises = slug === "lower-back-pain-relief"
    ? [baseExercise("plank", "Plank", { sets: 2, reps: 30, durationSeconds: 30, restSeconds: 30, muscles: ["Core", "Lower back"], guideId: "plank" }), baseExercise("lunge", "Walking Lunge", { sets: 2, reps: 10, durationSeconds: 30, restSeconds: 30, guideId: "lunge" })]
    : [baseExercise("shoulder-press", "Shoulder Press", { sets: 2, reps: 10, durationSeconds: 30, restSeconds: 30, guideId: "ohp" }), baseExercise("row", "Bent-over Row", { sets: 2, reps: 10, durationSeconds: 30, restSeconds: 30, guideId: "row" }), baseExercise("bench-press", "Bench Press", { sets: 2, reps: 10, durationSeconds: 30, restSeconds: 30, guideId: "bench-press" })];
  return withTotals({ slug, title: warmup.title, source: "just-for-you", sourceId: warmup.id, sessionId: slug, exercises, totalDurationSeconds: 0, exerciseCount: exercises.length, description: warmup.title });
}

function withTotals(routine: RoutineDetail): RoutineDetail {
  return { ...routine, totalDurationSeconds: routineTotalDurationSeconds(routine), exerciseCount: routine.exercises.length };
}

export function routineTotalDurationSeconds(routine: RoutineDetail): number {
  return routine.exercises.reduce((total, exercise) => total + exercise.durationSeconds * exercise.sets + exercise.restSeconds * Math.max(0, exercise.sets - 1), 0);
}

export function adjustExerciseDuration(routine: RoutineDetail, exerciseId: string, deltaSeconds: number): RoutineDetail {
  const exercises = routine.exercises.map((exercise) => exercise.id === exerciseId
    ? { ...exercise, durationSeconds: Math.max(5, exercise.durationSeconds + deltaSeconds) }
    : exercise);
  return withTotals({ ...routine, exercises });
}

export function adjustExerciseReps(routine: RoutineDetail, exerciseId: string, deltaReps: number): RoutineDetail {
  const exercises = routine.exercises.map((exercise) => exercise.id === exerciseId
    ? { ...exercise, reps: Math.max(1, exercise.reps + deltaReps) }
    : exercise);
  return withTotals({ ...routine, exercises });
}

export function resolveRoutine(slug: string | null | undefined): RoutineDetail | null {
  if (!slug) return null;
  const key = normalize(slug);

  const follow = FOLLOW_SESSIONS.find((session) => session.id === key || session.id === slug);
  if (follow) return fromFollowSession(follow, key);

  const warmup = justForYouRoutine(key);
  if (warmup) return warmup;

  const bodyFocus = bodyFocusRoutine(key);
  if (bodyFocus) return bodyFocus;

  const challenge = fromChallenge(key);
  if (challenge) return challenge;

  for (const plan of PREBUILT_PLANS) {
    if (normalize(plan.id) === key || normalize(plan.name) === key) return fromPlanDay(plan, 0, key);
    const dayMatch = /^(.*)-day-(\d+)$/.exec(key);
    if (dayMatch && normalize(plan.id) === normalize(dayMatch[1])) return fromPlanDay(plan, Number(dayMatch[2]) - 1, key);
  }

  return null;
}

export function routineToFollowSession(routine: RoutineDetail): FollowSession {
  const goal: PlanGoal = routine.focus?.includes("muscle") ? "muscle" : routine.focus?.includes("conditioning") ? "conditioning" : "strength";
  return {
    id: routine.sessionId,
    title: routine.title,
    subtitle: routine.description ?? routine.focus ?? "Custom routine",
    description: routine.description ?? "Customized workout detail routine.",
    focus: routine.focus ?? "Full body",
    focusKeys: ["Full body"],
    level: "All levels",
    minutes: Math.max(1, Math.round(routine.totalDurationSeconds / 60)),
    kcal: Math.max(1, Math.round(routine.totalDurationSeconds / 60 * 7)),
    equipment: routine.exercises[0]?.equipment ?? "None",
    intensity: "Moderate",
    accent: "signal",
    goalFit: [goal],
    exercises: routine.exercises.map((exercise) => {
      const guideId = exercise.guideId ?? exercise.id;
      const follow = FOLLOW_EXERCISES.find((item) => item.id === exercise.id || item.guideId === guideId || item.guideId === exercise.id);
      return {
        id: exercise.id,
        name: exercise.name,
        muscles: exercise.muscles,
        video: exercise.video ?? follow?.video ?? `/videos/${exercise.id}.mp4`,
        poster: exercise.poster ?? follow?.poster ?? `/videos/${exercise.id}.jpg`,
        durationSeconds: exercise.durationSeconds,
        restSeconds: exercise.restSeconds,
        sets: exercise.sets,
        reps: exercise.reps,
        guideId,
        cue: exercise.tip,
        loaded: !["pull-ups", "leg-raises", "hanging-crunches"].includes(exercise.id),
      };
    }),
  };
}


export interface ReadinessInfo { score: number; restRecommended?: boolean; label?: string; }
export interface ReadinessAdaptation {
  routine: RoutineDetail;
  applied: boolean;
  volumeScale: number;
  adjustments: string[];
  mobilitySuggested: boolean;
}

/** Readiness-aware adaptation. Low readiness scales volume down and suggests mobility work. Pure. */
export function adaptRoutineForReadiness(routine: RoutineDetail, readiness: ReadinessInfo | null | undefined): ReadinessAdaptation {
  const score = readiness?.score ?? 100;
  const low = score < 58 || readiness?.restRecommended === true;
  const moderate = !low && score < 80;
  if (!low && !moderate) {
    return { routine, applied: false, volumeScale: 1, adjustments: [], mobilitySuggested: false };
  }
  const volumeScale = low ? 0.5 : 0.8;
  const adjustments: string[] = [];
  const exercises = routine.exercises.map((exercise) => {
    const sets = Math.max(1, Math.round(exercise.sets * volumeScale));
    const reps = low ? Math.max(1, Math.round(exercise.reps * 0.9)) : exercise.reps;
    if (sets !== exercise.sets) adjustments.push(`${exercise.name}: ${exercise.sets}→${sets} sets`);
    return { ...exercise, sets, reps };
  });
  const adapted = withTotals({ ...routine, exercises });
  if (low) {
    adjustments.push(`Readiness ${score}: volume scaled to ${Math.round(volumeScale * 100)}%`);
    adjustments.push("Consider substituting mobility work or an active-recovery day.");
  } else {
    adjustments.push(`Readiness ${score}: volume scaled to ${Math.round(volumeScale * 100)}%`);
  }
  return { routine: adapted, applied: true, volumeScale, adjustments, mobilitySuggested: low };
}
