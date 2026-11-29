/** Pure report calculations. No side effects. */
export const MODERATE_MET = 5; // moderate-intensity exercise MET value

/** Minimal completed-session shape used by report calculations. */
export interface CompletedSession {
  id?: string;
  startedAt: string;
  endedAt?: string;
  status?: string;             // filter to "completed" when present
  durationSeconds?: number;    // explicit active duration (ActivitySession)
  totalDurationSeconds?: number;
  weightKg?: number;
  sets?: Array<{ reps?: number; weight?: number; durationSeconds?: number; restSeconds?: number }>;
}

export interface ReportSummary {
  totalWorkouts: number;
  totalActiveMinutes: number;
  estimatedKcal: number;
}

/** Estimated kcal = session duration (minutes) × moderate MET value. */
export function estimatedKcalForDurationSeconds(durationSeconds: number, met = MODERATE_MET): number {
  const minutes = Math.max(0, durationSeconds) / 60;
  return minutes * met;
}

export function sessionActiveSeconds(session: CompletedSession): number {
  if (typeof session.totalDurationSeconds === "number" && Number.isFinite(session.totalDurationSeconds)) return Math.max(0, session.totalDurationSeconds);
  if (typeof session.durationSeconds === "number" && Number.isFinite(session.durationSeconds)) return Math.max(0, session.durationSeconds);
  if (session.endedAt) {
    const start = new Date(session.startedAt).getTime();
    const end = new Date(session.endedAt).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) return (end - start) / 1000;
  }
  return (session.sets ?? []).reduce((total, set) => {
    const work = typeof set.durationSeconds === "number" ? set.durationSeconds : (set.reps ?? 0) * 3;
    const rest = typeof set.restSeconds === "number" ? set.restSeconds : 0;
    return total + Math.max(0, work) + Math.max(0, rest);
  }, 0);
}

export function isCompleted(session: CompletedSession): boolean {
  return session.status === undefined || session.status === "completed";
}

export function computeReportSummary(sessions: CompletedSession[], weightKg = 70): ReportSummary {
  const completed = sessions.filter(isCompleted);
  const totalSeconds = completed.reduce((total, s) => total + sessionActiveSeconds(s), 0);
  return {
    totalWorkouts: completed.length,
    totalActiveMinutes: Math.round(totalSeconds / 60),
    estimatedKcal: Math.round(completed.reduce((total, s) => total + estimatedKcalForDurationSeconds(sessionActiveSeconds(s)), 0)),
  };
}

export function dateKey(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Local-date keys of days with completed sessions. */
export function activeDayKeys(sessions: CompletedSession[]): Set<string> {
  const keys = new Set<string>();
  for (const s of sessions) if (isCompleted(s)) keys.add(dateKey(s.startedAt));
  return keys;
}

export function computeStreakDays(sessions: CompletedSession[], now = new Date()): number {
  const active = activeDayKeys(sessions);
  let streak = 0;
  const cursor = new Date(now); cursor.setHours(0, 0, 0, 0);
  if (!active.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (active.has(dateKey(cursor))) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
  return streak;
}

export interface CalendarDay { key: string; date: Date; inMonth: boolean; active: boolean; }

export function monthCalendar(year: number, month: number, active: Set<string>): CalendarDay[] {
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: CalendarDay[] = [];
  for (let i = 0; i < 42; i++) {
    const date = new Date(year, month, 1 - startOffset + i);
    const key = dateKey(date);
    days.push({ key, date, inMonth: date.getMonth() === month, active: active.has(key) });
  }
  return days.slice(0, startOffset + daysInMonth <= 35 ? 35 : 42);
}

export interface PersonalBest { exerciseName: string; metric: string; value: number; }

export function personalBests(sessions: CompletedSession[], limit = 5): PersonalBest[] {
  const best = new Map<string, PersonalBest>();
  for (const s of sessions.filter(isCompleted)) {
    for (const set of s.sets ?? []) {
      if (typeof set.weight === "number" && set.weight > 0) {
        const key = "w" + String((set as { exerciseName?: string }).exerciseName ?? "Exercise");
        const cur = best.get(key);
        if (!cur || set.weight > cur.value) best.set(key, { exerciseName: String((set as { exerciseName?: string }).exerciseName ?? "Exercise"), metric: "Top weight (kg)", value: set.weight });
      }
      if (typeof set.reps === "number" && set.reps > 0) {
        const key = "r" + String((set as { exerciseName?: string }).exerciseName ?? "Exercise");
        const cur = best.get(key);
        if (!cur || set.reps > cur.value) best.set(key, { exerciseName: String((set as { exerciseName?: string }).exerciseName ?? "Exercise"), metric: "Best reps", value: set.reps });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.value - a.value).slice(0, limit);
}

/** BMI = kg / m². Returns null for invalid input. */
export function computeBmi(weightKg: number, heightCm: number): number | null {
  if (!Number.isFinite(weightKg) || !Number.isFinite(heightCm) || weightKg <= 0 || heightCm <= 0) return null;
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function bmiCategory(bmi: number): string {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obese";
}
