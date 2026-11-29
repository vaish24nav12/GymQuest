/** Pure workout settings + body metrics helpers. Persistence lives in the zustand store. */
export type Unit = "kg" | "lbs";
export type DefaultMode = "time" | "reps";

export interface WorkoutSettings {
  prepTimerSeconds: number;   // 5–30, default 10
  restTimerSeconds: number;   // 10–120, default 30
  defaultMode: DefaultMode;   // "time" | "reps"
  backgroundMusic: boolean;
  ttsEnabled: boolean;        // Web Speech API cues
  soundOn: boolean;           // existing WebAudio cues
  keepScreenOn: boolean;      // Screen Wake Lock during active sessions
  dailyReminderEnabled: boolean;
  dailyReminderTime: string;  // HH:MM local
  units: Unit;                // kg | lbs
  voiceRate: number;          // 0.5–1.5 for Test Voice preview
  voicePitch: number;         // 0.5–1.5
}

export const WORKOUT_SETTINGS_DEFAULTS: WorkoutSettings = {
  prepTimerSeconds: 10,
  restTimerSeconds: 30,
  defaultMode: "time",
  backgroundMusic: false,
  ttsEnabled: true,
  soundOn: true,
  keepScreenOn: true,
  dailyReminderEnabled: false,
  dailyReminderTime: "08:00",
  units: "kg",
  voiceRate: 1,
  voicePitch: 1,
};

export const PREP_TIMER_MIN = 5;
export const PREP_TIMER_MAX = 30;
export const REST_TIMER_MIN = 10;
export const REST_TIMER_MAX = 120;

export function clampPrepTimerSeconds(value: number): number {
  return clampInt(value, PREP_TIMER_MIN, PREP_TIMER_MAX, WORKOUT_SETTINGS_DEFAULTS.prepTimerSeconds);
}
export function clampRestTimerSeconds(value: number): number {
  return clampInt(value, REST_TIMER_MIN, REST_TIMER_MAX, WORKOUT_SETTINGS_DEFAULTS.restTimerSeconds);
}
function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function normalizeWorkoutSettings(input: unknown): WorkoutSettings {
  const raw = (input ?? {}) as Partial<Record<keyof WorkoutSettings, unknown>>;
  const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
  const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
  const time = typeof raw.dailyReminderTime === "string" && /^\d{2}:\d{2}$/.test(raw.dailyReminderTime) ? raw.dailyReminderTime : WORKOUT_SETTINGS_DEFAULTS.dailyReminderTime;
  return {
    prepTimerSeconds: clampPrepTimerSeconds(num(raw.prepTimerSeconds, WORKOUT_SETTINGS_DEFAULTS.prepTimerSeconds)),
    restTimerSeconds: clampRestTimerSeconds(num(raw.restTimerSeconds, WORKOUT_SETTINGS_DEFAULTS.restTimerSeconds)),
    defaultMode: raw.defaultMode === "reps" || raw.defaultMode === "time" ? raw.defaultMode : WORKOUT_SETTINGS_DEFAULTS.defaultMode,
    backgroundMusic: bool(raw.backgroundMusic, WORKOUT_SETTINGS_DEFAULTS.backgroundMusic),
    ttsEnabled: bool(raw.ttsEnabled, WORKOUT_SETTINGS_DEFAULTS.ttsEnabled),
    soundOn: bool(raw.soundOn, WORKOUT_SETTINGS_DEFAULTS.soundOn),
    keepScreenOn: bool(raw.keepScreenOn, WORKOUT_SETTINGS_DEFAULTS.keepScreenOn),
    dailyReminderEnabled: bool(raw.dailyReminderEnabled, WORKOUT_SETTINGS_DEFAULTS.dailyReminderEnabled),
    dailyReminderTime: time,
    units: raw.units === "lbs" || raw.units === "kg" ? raw.units : WORKOUT_SETTINGS_DEFAULTS.units,
    voiceRate: Math.max(0.5, Math.min(1.5, num(raw.voiceRate, WORKOUT_SETTINGS_DEFAULTS.voiceRate))),
    voicePitch: Math.max(0.5, Math.min(1.5, num(raw.voicePitch, WORKOUT_SETTINGS_DEFAULTS.voicePitch))),
  };
}

export const WORKOUT_SETTINGS_STORAGE_KEY = "gq-workout-settings";

export interface BodyMetrics {
  enabled: boolean;       // opt-in "Enable Body Metrics"
  heightCm: number;       // canonical cm; UI respects units
  weightKg: number;       // latest known weight, canonical kg
}

export interface WeightLog {
  id: string;
  date: string;           // ISO datetime
  weightKg: number;       // canonical kg; UI converts kg/lbs
  unit: Unit;
}

export const BODY_METRICS_DEFAULTS: BodyMetrics = { enabled: false, heightCm: 175, weightKg: 70 };

export function normalizeBodyMetrics(input: unknown): BodyMetrics {
  const raw = (input ?? {}) as Partial<Record<keyof BodyMetrics, unknown>>;
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : BODY_METRICS_DEFAULTS.enabled,
    heightCm: typeof raw.heightCm === "number" && Number.isFinite(raw.heightCm) && raw.heightCm > 0 ? raw.heightCm : BODY_METRICS_DEFAULTS.heightCm,
    weightKg: typeof raw.weightKg === "number" && Number.isFinite(raw.weightKg) && raw.weightKg > 0 ? raw.weightKg : BODY_METRICS_DEFAULTS.weightKg,
  };
}

export function kgToLbs(kg: number): number { return kg * 2.2046226218; }
export function lbsToKg(lbs: number): number { return lbs / 2.2046226218; }
export function displayWeight(kg: number, unit: Unit): number { return Math.round((unit === "lbs" ? kgToLbs(kg) : kg) * 10) / 10; }
