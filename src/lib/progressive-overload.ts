/** Smart progressive-overload auto-fill. Pure. */
export interface LoggedSetLike { exerciseId: string; reps: number; weight: number; completedAt?: string; }
export interface SessionLike { startedAt?: string; sets: LoggedSetLike[]; }
export interface SetPrefill { weight: number; reps: number; }

export function exerciseKeys(exerciseId: string, guideId?: string): string[] {
  return [...new Set([guideId, exerciseId].filter(Boolean) as string[])];
}

/** Last logged set for this specific exercise (matches exerciseId OR guideId). */
export function lastLoggedSet(history: SessionLike[], exerciseId: string, guideId?: string): LoggedSetLike | null {
  const keys = exerciseKeys(exerciseId, guideId);
  const sessions = [...history].sort((a, b) => (b.startedAt ?? "").localeCompare(a.startedAt ?? ""));
  for (const session of sessions) {
    const sets = [...(session.sets ?? [])].reverse(); // last set of the session first
    for (const set of sets) if (keys.includes(set.exerciseId)) return set;
  }
  return null;
}

/** Auto-fill weight + reps from the last logged session for this exercise; fall back to provided defaults. */
export function progressiveOverloadPrefill(history: SessionLike[], exerciseId: string, guideId: string | undefined, fallback: SetPrefill): SetPrefill {
  const last = lastLoggedSet(history, exerciseId, guideId);
  if (!last) return { weight: Math.max(0, fallback.weight), reps: Math.max(1, Math.round(fallback.reps)) };
  return { weight: Math.max(0, last.weight), reps: Math.max(1, Math.round(last.reps)) };
}

/** Build last-weight + last-reps maps keyed by exerciseId for a whole session view. */
export function lastSessionMaps(history: SessionLike[]): { lastWeights: Map<string, number>; lastReps: Map<string, number> } {
  const lastWeights = new Map<string, number>();
  const lastReps = new Map<string, number>();
  for (const session of history) {
    for (const set of session.sets ?? []) {
      lastWeights.set(set.exerciseId, set.weight);
      if (set.reps > 0) lastReps.set(set.exerciseId, set.reps);
    }
  }
  return { lastWeights, lastReps };
}
