import { describe, expect, it } from "vitest";
import { computePathStatuses, QUEST_PATHS } from "./quest-map";
import type { UserQuest } from "./types";

const movement = QUEST_PATHS.find((p) => p.id === "movement")!;

describe("quest map progression", () => {
  it("opens the first node and locks later nodes", () => {
    const statuses = computePathStatuses(movement, [], [], [], 1);
    expect(statuses.m1).toBe("available");
    expect(statuses.m2).toBe("locked");
    expect(statuses.m4).toBe("locked");
  });

  it("unlocks the next node when its prerequisite is completed", () => {
    const quests: UserQuest[] = [{ questId: "q-walk", state: "completed", completedAt: new Date().toISOString() }];
    const statuses = computePathStatuses(movement, quests, [], [], 1);
    expect(statuses.m1).toBe("completed");
    expect(statuses.m2).toBe("available");
    expect(statuses.m3).toBe("locked");
  });

  it("marks achievement nodes only when unlocked", () => {
    const quests: UserQuest[] = [
      { questId: "q-walk", state: "completed" },
      { questId: "q-mobility", state: "completed" },
      { questId: "q-balance", state: "completed" },
    ];
    const before = computePathStatuses(movement, quests, [], [], 1);
    expect(before.m4).toBe("available");
    const after = computePathStatuses(movement, quests, [{ achievementId: "a-curious", unlockedAt: "" }], [], 1);
    expect(after.m4).toBe("completed");
  });

  it("has six distinct, navigable paths", () => {
    expect(QUEST_PATHS).toHaveLength(6);
    expect(new Set(QUEST_PATHS.map((p) => p.id)).size).toBe(6);
    QUEST_PATHS.forEach((p) => expect(p.nodes.length).toBeGreaterThanOrEqual(4));
  });
});
