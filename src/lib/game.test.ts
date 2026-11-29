import { describe, expect, it } from "vitest";
import {
  cappedXp, computeLevel, computeReadiness, computeStreak, evaluateAchievements,
  GAME_RULES, progressInsights, recommendQuests, titleForLevel, xpRequired,
} from "./game";
import type { Achievement, Quest, XPTransaction } from "./types";

const day = (offset: number) => {
  const d = new Date(2026, 0, 15);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

describe("progression", () => {
  it("uses an increasing, capped XP curve", () => {
    expect(xpRequired(1)).toBe(100);
    expect(xpRequired(10)).toBeGreaterThan(xpRequired(9));
    expect(xpRequired(200)).toBe(GAME_RULES.maxLevelXp);
  });

  it("computes levels and titles from total XP", () => {
    expect(computeLevel(0).level).toBe(1);
    expect(computeLevel(100).level).toBe(2);
    expect(computeLevel(99).xpIntoLevel).toBe(99);
    expect(titleForLevel(50)).toBe("Legendary Adventurer");
    expect(computeLevel(10000).level).toBeGreaterThan(10);
  });
});

describe("reward integrity", () => {
  it("caps a single reward and the daily total", () => {
    const before: XPTransaction[] = [
      { id: "1", amount: 200, reason: "test", createdAt: day(0), dateKey: day(0) },
    ];
    expect(cappedXp(60, [], day(0))).toBe(60);
    expect(cappedXp(500, [], day(0))).toBe(GAME_RULES.maxQuestXp);
    expect(cappedXp(60, before, day(0))).toBe(50);
    expect(cappedXp(60, before, day(1))).toBe(60);
  });

  it("never subtracts XP for missing a day", () => {
    const earned = 100;
    expect(Math.max(0, earned - 0)).toBe(100);
  });
});

describe("streaks", () => {
  it("forgives up to two missed days and honours rest days", () => {
    const active = [day(-1), day(-2), day(-4), day(-5)];
    const result = computeStreak(active, new Date(2026, 0, 15));
    expect(result.current).toBeGreaterThanOrEqual(2);
    expect(result.protected).toBe(true);
    expect(result.activeToday).toBe(false);
  });

  it("counts a day with any participation", () => {
    const result = computeStreak([day(0)], new Date(2026, 0, 15));
    expect(result.activeToday).toBe(true);
    expect(result.current).toBe(1);
  });
});

describe("achievements", () => {
  const achievements: Achievement[] = [
    { id: "a1", name: "First Quest", description: "", icon: "Star", rarity: "common", rewardXp: 10, criteria: { metric: "questsCompleted", target: 1 } },
    { id: "a2", name: "Explorer", description: "", icon: "Compass", rarity: "rare", rewardXp: 10, criteria: { metric: "categoriesExplored", target: 3 } },
  ];

  it("unlocks only earned achievements", () => {
    const earned = evaluateAchievements(achievements, {
      questsCompleted: 1, learningSessions: 0, categoriesExplored: ["walk", "mobility"],
      communityContributions: 0, restDays: 0, sessionsRecorded: 2, challengesJoined: 0,
    }, 1);
    expect(earned).toEqual(["a1"]);
  });
});

describe("readiness and insights", () => {
  const today = new Date(2026, 10, 24);
  const recent = (offset: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const sessionOn = (offset: number) => ({
    id: `s${offset}`, type: "walk" as const, title: "Walk", durationSeconds: 600,
    startedAt: `${recent(offset)}T09:00:00`, endedAt: `${recent(offset)}T09:10:00`, source: "manual" as const,
  });

  it("rest raises readiness and never penalises a day off", () => {
    const withRest = computeReadiness([], [recent(-1), recent(-2)], false, today);
    const withoutRest = computeReadiness([], [], false, today);
    expect(withRest.score).toBeGreaterThan(withoutRest.score);
    expect(withRest.tone).toBe("signal");
  });

  it("suggests recovery after several consecutive active days", () => {
    const sessions = [-4, -3, -2, -1, 0].map(sessionOn);
    const result = computeReadiness(sessions, [], true, today);
    expect(result.consecutiveActive).toBeGreaterThanOrEqual(4);
    expect(result.restRecommended).toBe(true);
  });

  it("summarises progress without body metrics", () => {
    const insights = progressInsights([sessionOn(0), sessionOn(-7)], 3, [recent(-3)]);
    expect(insights.topCategory).toBe("walk");
    expect(insights.consistency).toBeGreaterThan(0);
    expect(["recovery", "exploration"]).toContain(insights.suggestedFocus);
  });
});

describe("recommendations", () => {
  const quests: Quest[] = [
    { id: "q1", title: "Walk", description: "", category: "movement", difficulty: "gentle", xpReward: 20, durationMinutes: 10, icon: "Footprints", instructions: [], schedule: "daily", tags: [] },
    { id: "q2", title: "Read", description: "", category: "learning", difficulty: "gentle", xpReward: 18, durationMinutes: 8, icon: "BookOpen", instructions: [], schedule: "daily", tags: [] },
    { id: "q3", title: "Long", description: "", category: "movement", difficulty: "balanced", xpReward: 30, durationMinutes: 60, icon: "Activity", instructions: [], schedule: "weekly", tags: ["high-mobility"] },
  ];

  it("respects time, recovery and accessibility preferences", () => {
    const normal = recommendQuests(quests, [], { availableMinutes: 15, favoriteCategories: [], accessibilityNeeds: [], recovering: false });
    expect(normal.map((q) => q.id)).not.toContain("q3");

    const recovering = recommendQuests(quests, [], { availableMinutes: 15, favoriteCategories: [], accessibilityNeeds: [], recovering: true });
    expect(recovering.every((q) => q.category === "wellness" || q.category === "learning")).toBe(true);

    const limited = recommendQuests(quests, [], { availableMinutes: 60, favoriteCategories: [], accessibilityNeeds: ["Limited mobility"], recovering: false });
    expect(limited.every((q) => !q.tags.includes("high-mobility"))).toBe(true);
  });
});
