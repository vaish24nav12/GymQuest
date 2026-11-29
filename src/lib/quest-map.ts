import type { UserQuest, UserAchievement } from "./types";

export type MapNodeKind = "quest" | "milestone" | "achievement" | "cosmetic";

export interface MapNode {
  id: string;
  title: string;
  description: string;
  kind: MapNodeKind;
  icon: string;
  /** Quest id, achievement id or cosmetic id depending on kind. */
  refId?: string;
  prerequisiteIds: string[];
  /** Level requirement for milestone nodes. */
  level?: number;
}

export interface MapPath {
  id: string;
  title: string;
  tagline: string;
  description: string;
  icon: string;
  color: string;
  nodes: MapNode[];
}

export const QUEST_PATHS: MapPath[] = [
  {
    id: "movement",
    title: "Movement Explorer",
    tagline: "Move at your own pace",
    description: "Gentle ways to explore movement, with rest always welcome.",
    icon: "Footprints",
    color: "#0E5C4B",
    nodes: [
      { id: "m1", kind: "quest", refId: "q-walk", title: "First Steps", description: "Take a short neighbourhood walk.", icon: "Footprints", prerequisiteIds: [] },
      { id: "m2", kind: "quest", refId: "q-mobility", title: "Morning Mobility", description: "A gentle mobility learning session.", icon: "Waves", prerequisiteIds: ["m1"] },
      { id: "m3", kind: "quest", refId: "q-balance", title: "Steady Balance", description: "Learn one supported balance movement.", icon: "Leaf", prerequisiteIds: ["m2"] },
      { id: "m4", kind: "achievement", refId: "a-curious", title: "Curious Explorer", description: "Try three activity categories.", icon: "Compass", prerequisiteIds: ["m3"] },
    ],
  },
  {
    id: "learning",
    title: "Learning Path",
    tagline: "Knowledge is progress",
    description: "Reading and understanding count as a full quest.",
    icon: "BookOpen",
    color: "#8E887C",
    nodes: [
      { id: "l1", kind: "quest", refId: "q-learn", title: "Learn a Movement", description: "Read about one exercise and its modifications.", icon: "BookOpen", prerequisiteIds: [] },
      { id: "l2", kind: "quest", refId: "q-educational", title: "Wellness Reading", description: "Explore a credible healthy-habits topic.", icon: "Brain", prerequisiteIds: ["l1"] },
      { id: "l3", kind: "quest", refId: "q-strength", title: "Strength Fundamentals", description: "Understand one beginner movement pattern.", icon: "Dumbbell", prerequisiteIds: ["l2"] },
      { id: "l4", kind: "achievement", refId: "a-learner", title: "Learning Champion", description: "Complete five learning quests.", icon: "Award", prerequisiteIds: ["l3"] },
    ],
  },
  {
    id: "wellness",
    title: "Wellness Path",
    tagline: "Recovery counts",
    description: "Breathing, rest and balance — no intensity required.",
    icon: "Moon",
    color: "#0E5C4B",
    nodes: [
      { id: "w1", kind: "quest", refId: "q-breath", title: "Calm Breathing", description: "A few mindful minutes.", icon: "Heart", prerequisiteIds: [] },
      { id: "w2", kind: "quest", refId: "q-recovery", title: "Recovery Ritual", description: "Take a deliberate rest break.", icon: "Moon", prerequisiteIds: ["w1"] },
      { id: "w3", kind: "quest", refId: "q-routine", title: "Balanced Routine", description: "Plan movement, learning and rest.", icon: "Target", prerequisiteIds: ["w2"] },
      { id: "w4", kind: "cosmetic", refId: "c-acc-2", title: "Rest Halo", description: "Unlock the Recovery Advocate accessory.", icon: "Sparkles", prerequisiteIds: ["w3"] },
    ],
  },
  {
    id: "flexibility",
    title: "Flexibility Path",
    tagline: "Room to move",
    description: "Explore comfortable ranges without forcing anything.",
    icon: "Sparkles",
    color: "#0E5C4B",
    nodes: [
      { id: "f1", kind: "quest", refId: "q-stretch", title: "Flexibility Notes", description: "Read one flexibility guide.", icon: "Sparkles", prerequisiteIds: [] },
      { id: "f2", kind: "quest", refId: "q-mobility", title: "Gentle Mobility", description: "A short, comfortable mobility session.", icon: "Waves", prerequisiteIds: ["f1"] },
      { id: "f3", kind: "milestone", title: "Level 5", description: "Reach level 5 through consistent participation.", icon: "Star", prerequisiteIds: ["f2"], level: 5 },
      { id: "f4", kind: "cosmetic", refId: "c-style-2", title: "Wayfinder Style", description: "Unlock a new avatar style.", icon: "Gem", prerequisiteIds: ["f3"] },
    ],
  },
  {
    id: "balance",
    title: "Balance Path",
    tagline: "Small, steady wins",
    description: "Balance is a skill you build gently, with support nearby.",
    icon: "Leaf",
    color: "#0E5C4B",
    nodes: [
      { id: "ba1", kind: "quest", refId: "q-balance", title: "Balance Basics", description: "Learn one supported balance exercise.", icon: "Leaf", prerequisiteIds: [] },
      { id: "ba2", kind: "quest", refId: "q-mobility", title: "Mobility Support", description: "Explore mobility that helps balance.", icon: "Waves", prerequisiteIds: ["ba1"] },
      { id: "ba3", kind: "quest", refId: "q-routine", title: "Balanced Week", description: "Plan a week with rest built in.", icon: "Target", prerequisiteIds: ["ba2"] },
      { id: "ba4", kind: "achievement", refId: "a-rest", title: "Rest Advocate", description: "Declare two rest days.", icon: "Moon", prerequisiteIds: ["ba3"] },
    ],
  },
  {
    id: "explorer",
    title: "Activity Explorer",
    tagline: "Try something new",
    description: "Variety keeps the journey interesting — and never competitive.",
    icon: "Compass",
    color: "#CFC9BD",
    nodes: [
      { id: "x1", kind: "quest", refId: "q-explore", title: "Explore a Category", description: "Visit an activity category you haven't tried.", icon: "Compass", prerequisiteIds: [] },
      { id: "x2", kind: "quest", refId: "q-community", title: "Share a Win", description: "Share a learning moment with the community.", icon: "Users", prerequisiteIds: ["x1"] },
      { id: "x3", kind: "milestone", title: "Level 10", description: "Reach level 10 — Quest Seeker.", icon: "Trophy", prerequisiteIds: ["x2"], level: 10 },
      { id: "x4", kind: "cosmetic", refId: "c-outfit-3", title: "Champion Armour", description: "Unlock a level-based outfit.", icon: "Crown", prerequisiteIds: ["x3"] },
    ],
  },
];

export type NodeStatus = "completed" | "available" | "locked";

export function nodeStatus(
  node: MapNode,
  quests: UserQuest[],
  achievements: UserAchievement[],
  owned: string[],
  level: number,
  statusOf: (id: string) => NodeStatus,
): NodeStatus {
  if (statusOf(node.id) === "completed") return "completed";
  const prerequisitesMet = node.prerequisiteIds.every((id) => statusOf(id) === "completed");
  if (!prerequisitesMet) return "locked";
  if (node.kind === "quest") {
    return quests.find((q) => q.questId === node.refId)?.state === "completed" ? "completed" : "available";
  }
  if (node.kind === "achievement") return achievements.some((a) => a.achievementId === node.refId) ? "completed" : "available";
  if (node.kind === "cosmetic") return owned.includes(node.refId ?? "") ? "completed" : "available";
  return level >= (node.level ?? 999) ? "completed" : "available";
}

export function computePathStatuses(
  path: MapPath,
  quests: UserQuest[],
  achievements: UserAchievement[],
  owned: string[],
  level: number,
): Record<string, NodeStatus> {
  const statuses: Record<string, NodeStatus> = {};
  const resolve = (id: string): NodeStatus => {
    if (statuses[id]) return statuses[id];
    const node = path.nodes.find((n) => n.id === id);
    if (!node) return "locked";
    // Resolve prerequisites first, guarding against cycles.
    statuses[id] = "locked";
    const prerequisitesMet = node.prerequisiteIds.every((p) => resolve(p) === "completed");
    const base = nodeStatus(node, quests, achievements, owned, level, (pid) => statuses[pid] ?? "locked");
    const result = prerequisitesMet ? base : "locked";
    statuses[id] = result;
    return result;
  };
  path.nodes.forEach((n) => resolve(n.id));
  return statuses;
}
