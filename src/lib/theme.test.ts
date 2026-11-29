import { describe, expect, it } from "vitest";
import { nextThemeMode, normalizeTheme, resolveTheme, themeColor, themeIcon, themeLabel } from "./theme";

describe("theme", () => {
  it("normalises legacy paper themes to system", () => {
    expect(normalizeTheme("midnight")).toBe("system");
    expect(normalizeTheme("aurora")).toBe("system");
    expect(normalizeTheme("ember")).toBe("system");
    expect(normalizeTheme(undefined)).toBe("system");
    expect(normalizeTheme("dark")).toBe("dark");
  });

  it("resolves system against the OS preference", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("cycles light to dark to system", () => {
    expect(nextThemeMode("light")).toBe("dark");
    expect(nextThemeMode("dark")).toBe("system");
    expect(nextThemeMode("system")).toBe("light");
    expect(nextThemeMode("midnight")).toBe("light");
  });

  it("reports matching colour, label and icon", () => {
    expect(themeColor("dark")).toBe("#101211");
    expect(themeColor("light")).toBe("#F5F3EE");
    expect(themeLabel("system")).toBe("System");
    expect(themeIcon("dark")).toBe("Moon");
  });
});
