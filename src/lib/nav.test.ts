import { describe, expect, it } from "vitest";
import { isNavActive, pageLabel, PRIMARY_NAV } from "./nav";

describe("primary navigation", () => {
  it("has the five product areas in order", () => {
    expect(PRIMARY_NAV.map((item) => item.label)).toEqual(["Home", "Train", "Explore", "Progress", "Community"]);
    expect(new Set(PRIMARY_NAV.map((item) => item.href)).size).toBe(5);
  });

  it("marks Home only on the root route", () => {
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/", "/progress")).toBe(false);
  });

  it("keeps child routes inside their area", () => {
    expect(isNavActive("/workouts", "/workouts")).toBe(true);
    expect(isNavActive("/sessions", "/exercises")).toBe(true);
    expect(isNavActive("/progress", "/report")).toBe(true);
    expect(isNavActive("/community", "/community")).toBe(true);
  });

  it("does not activate two areas at once", () => {
    const active = PRIMARY_NAV.filter((item) => isNavActive(item.href, "/sessions"));
    expect(active).toHaveLength(1);
  });

  it("labels known and dynamic routes", () => {
    expect(pageLabel("/settings")).toBe("Settings");
    expect(pageLabel("/session/upper-push")).toBe("Session");
    expect(pageLabel("/routines/foundation")).toBe("Routine");
    expect(pageLabel("/unknown")).toBe("GymQuest");
  });
});
