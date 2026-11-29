/** Theme preference logic. Pure functions so the pre-paint script and tests share one truth. */

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "gymquest-demo-v1";

/** Older builds stored paper tints. They all resolve to the system default now. */
export function normalizeTheme(value: unknown): ThemeMode {
  if (value === "light" || value === "dark" || value === "system") return value;
  return "system";
}

export function resolveTheme(mode: unknown, systemPrefersDark: boolean): ResolvedTheme {
  const normalized = normalizeTheme(mode);
  if (normalized === "dark") return "dark";
  if (normalized === "light") return "light";
  return systemPrefersDark ? "dark" : "light";
}

export function nextThemeMode(mode: unknown): ThemeMode {
  const normalized = normalizeTheme(mode);
  if (normalized === "light") return "dark";
  if (normalized === "dark") return "system";
  return "light";
}

export function themeColor(theme: ResolvedTheme): string {
  return theme === "dark" ? "#101211" : "#F5F3EE";
}

export function themeLabel(mode: unknown): string {
  const normalized = normalizeTheme(mode);
  if (normalized === "light") return "Light";
  if (normalized === "dark") return "Dark";
  return "System";
}

export function themeIcon(mode: unknown): string {
  const normalized = normalizeTheme(mode);
  if (normalized === "light") return "Sun";
  if (normalized === "dark") return "Moon";
  return "Monitor";
}
