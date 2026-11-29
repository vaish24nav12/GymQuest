import type {
  Achievement,
  AchievementMetric,
  ActivitySession,
  Cosmetic,
  GameStats,
  LevelUpEvent,
  Quest,
  UserQuest,
  XPTransaction,
} from "./types";

/** All progression constants live here so balance changes never touch UI code. */
export const GAME_RULES = {
  baseXp: 100,
  growth: 1.12,
  maxLevelXp: 5000,
  maxQuestXp: 60,
  /** Hard ceiling per calendar day. Resting never subtracts XP. */
  dailyXpCap: 250,
  maxAchievementXp: 150,
} as const;

export const LEVEL_TITLES: Record<number, string> = {
  1: "New Adventurer",
  5: "Explorer",
  10: "Quest Seeker",
  20: "Trailblazer",
  30: "Champion",
  50: "Legendary Adventurer",
};

export function titleForLevel(level: number): string {
  const milestones = Object.keys(LEVEL_TITLES)
    .map(Number)
    .sort((a, b) => a - b);
  let title = LEVEL_TITLES[1];
  for (const milestone of milestones) {
    if (level >= milestone) title = LEVEL_TITLES[milestone];
  }
  return title;
}

/** XP needed to advance FROM the given level. Increases gently, then caps. */
export function xpRequired(level: number): number {
  if (level < 1) return GAME_RULES.baseXp;
  return Math.min(
    GAME_RULES.maxLevelXp,
    Math.round(GAME_RULES.baseXp * Math.pow(GAME_RULES.growth, level - 1)),
  );
}

export function computeLevel(totalXp: number): {
  level: number;
  title: string;
  currentXp: number;
  xpForNext: number;
  progress: number;
  xpIntoLevel: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let need = xpRequired(level);
  while (remaining >= need && level < 999) {
    remaining -= need;
    level += 1;
    need = xpRequired(level);
  }
  return {
    level,
    title: titleForLevel(level),
    currentXp: totalXp,
    xpForNext: need,
    progress: Math.min(100, Math.round((remaining / need) * 100)),
    xpIntoLevel: remaining,
  };
}

export function dateKey(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** XP already earned today, used to enforce the daily cap. */
export function xpEarnedOn(transactions: XPTransaction[], key = dateKey()): number {
  return transactions
    .filter((t) => t.dateKey === key && t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);
}

export function cappedXp(
  requested: number,
  transactions: XPTransaction[],
  key = dateKey(),
): number {
  const remaining = Math.max(0, GAME_RULES.dailyXpCap - xpEarnedOn(transactions, key));
  return Math.max(0, Math.min(Math.floor(requested), GAME_RULES.maxQuestXp, remaining));
}

export interface StreakResult {
  current: number;
  longest: number;
  restDays: number;
  activeToday: boolean;
  /** True when the streak survived a missed day thanks to the grace rule. */
  protected: boolean;
}

/**
 * Break-friendly streak: a day counts as participation when there is a session,
 * a completed quest, or a declared rest day. Two consecutive missed days are
 * forgiven (no shame, no penalty); a third breaks the chain without any deduction.
 */
export function computeStreak(
  participationDates: string[],
  today = new Date(),
): StreakResult {
  const unique = new Set(participationDates.map((d) => dateKey(d)));
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let current = 0;
  let misses = 0;
  let protectedChain = false;
  const todayKey = dateKey(cursor);

  if (!unique.has(todayKey)) {
    // Do not break a streak merely because the day is still young.
    cursor.setDate(cursor.getDate() - 1);
  }

  for (let i = 0; i < 400; i += 1) {
    const key = dateKey(cursor);
    if (unique.has(key)) {
      current += 1;
      misses = 0;
    } else {
      misses += 1;
      if (misses > 2) break;
      protectedChain = true;
    }
    cursor.setDate(cursor.getDate() - 1);
  }

  const sorted = [...unique].sort();
  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of sorted) {
    const d = new Date(`${key}T12:00:00`);
    if (prev && Math.round((d.getTime() - prev.getTime()) / 86_400_000) === 1) run += 1;
    else run = 1;
    longest = Math.max(longest, run);
    prev = d;
  }

  return {
    current,
    longest,
    restDays: 0,
    activeToday: unique.has(todayKey),
    protected: protectedChain,
  };
}

export function statsFrom(
  quests: UserQuest[],
  sessions: ActivitySession[],
  transactions: XPTransaction[],
  communityContributions: number,
  challengesJoined: number,
  restDays: number,
  catalog?: Quest[],
): GameStats {
  const questIds = new Set(quests.filter((q) => q.state === "completed").map((q) => q.questId));
  const learningQuests = catalog?.filter((q) => q.category === "learning" && questIds.has(q.id)).length ?? 0;
  return {
    questsCompleted: questIds.size,
    learningSessions: sessions.filter((s) => s.type === "learning").length + learningQuests,
    categoriesExplored: [...new Set(sessions.map((s) => s.type))],
    communityContributions,
    restDays,
    sessionsRecorded: sessions.length,
    challengesJoined,
  };
}

export function evaluateAchievements(
  achievements: Achievement[],
  stats: GameStats,
  level: number,
): string[] {
  const values: Record<AchievementMetric, number> = {
    questsCompleted: stats.questsCompleted,
    learningSessions: stats.learningSessions,
    categoriesExplored: stats.categoriesExplored.length,
    communityContributions: stats.communityContributions,
    restDays: stats.restDays,
    sessionsRecorded: stats.sessionsRecorded,
    level,
    challengesJoined: stats.challengesJoined,
  };
  return achievements
    .filter((a) => values[a.criteria.metric] >= a.criteria.target)
    .map((a) => a.id);
}

export function cosmeticsUnlockedAt(
  cosmetics: Cosmetic[],
  level: number,
  achievementIds: string[],
): Cosmetic[] {
  return cosmetics.filter((c) => {
    if (c.unlock.type === "level") return level >= Number(c.unlock.value ?? 999);
    if (c.unlock.type === "achievement") return achievementIds.includes(String(c.unlock.value));
    return c.unlock.type === "free";
  });
}

export function buildLevelUpEvent(
  before: number,
  after: number,
  cosmetics: Cosmetic[],
  achievementIds: string[],
): LevelUpEvent | null {
  if (after <= before) return null;
  return {
    level: after,
    title: titleForLevel(after),
    unlockedCosmetics: cosmeticsUnlockedAt(cosmetics, after, achievementIds).filter((c) => {
      const unlockLevel = Number(c.unlock.value);
      return c.unlock.type === "level" && unlockLevel > before && unlockLevel <= after;
    }),
    at: new Date().toISOString(),
  };
}

export function questById(quests: Quest[], id: string): Quest | undefined {
  return quests.find((q) => q.id === id);
}

/** Configurable recommender: variety, recency, rest and stated preferences. */
export function recommendQuests(
  quests: Quest[],
  userQuests: UserQuest[],
  preferences: {
    availableMinutes: number;
    favoriteCategories: string[];
    accessibilityNeeds: string[];
    recovering: boolean;
  },
  limit = 4,
): Quest[] {
  const completedRecently = new Set(
    userQuests
      .filter((q) => q.state === "completed" && q.completedAt)
      .filter((q) => Date.now() - new Date(q.completedAt!).getTime() < 3 * 86_400_000)
      .map((q) => q.questId),
  );

  const scored = quests
    .filter((q) => !completedRecently.has(q.id))
    .filter((q) => !preferences.recovering || q.category === "wellness" || q.category === "learning")
    .filter((q) => q.durationMinutes <= preferences.availableMinutes)
    .filter((q) =>
      preferences.accessibilityNeeds.length === 0
        ? true
        : !q.tags.includes("high-mobility"),
    )
    .map((q) => ({
      quest: q,
      score:
        (preferences.favoriteCategories.includes(q.category) ? 3 : 0) +
        (q.difficulty === "gentle" ? 2 : q.difficulty === "light" ? 1 : 0) +
        Math.max(0, 4 - q.durationMinutes / 10),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.quest);

  return scored;
}

export interface Readiness {
  score: number;
  label: string;
  tone: "signal" | "amber" | "ember" | "steel";
  guidance: string;
  restRecommended: boolean;
  consecutiveActive: number;
}

/**
 * A gentle, non-medical readiness signal derived only from participation and rest.
 * Rest raises readiness; it never penalises someone for taking a day off.
 */
export function computeReadiness(
  sessions: ActivitySession[],
  restDates: string[],
  streakActiveToday: boolean,
  today = new Date(),
): Readiness {
  const days = lastNDays(7, today);
  const rest = new Set(restDates);
  const active = new Set(sessions.map((s) => s.startedAt.slice(0, 10)));

  let consecutive = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    const key = days[i];
    if (active.has(key)) consecutive += 1;
    else break;
  }
  if (!streakActiveToday && days.length) {
    // A day that is still young should not be treated as a missed day.
    const yesterday = days[days.length - 2];
    if (yesterday && active.has(yesterday)) consecutive = Math.max(0, consecutive - 0);
  }

  const recentRest = days.slice(-4).filter((d) => rest.has(d)).length;
  const recentActive = days.slice(-4).filter((d) => active.has(d)).length;
  const raw = 72 + recentRest * 9 - Math.max(0, consecutive - 2) * 7 - Math.max(0, recentActive - 3) * 4;
  const score = Math.max(25, Math.min(100, Math.round(raw)));
  const restRecommended = score < 58 || consecutive >= 4;

  if (score >= 80) {
    return { score, label: "Ready to move", tone: "signal", guidance: "You have room for a gentle quest or a learning session.", restRecommended, consecutiveActive: consecutive };
  }
  if (score >= 62) {
    return { score, label: "Steady", tone: "steel", guidance: "Keep it balanced — a short session or a reading quest both count.", restRecommended, consecutiveActive: consecutive };
  }
  if (score >= 45) {
    return { score, label: "Go gently", tone: "amber", guidance: "A recovery day or a learning-only quest is a strong choice today.", restRecommended, consecutiveActive: consecutive };
  }
  return { score, label: "Recovery suggested", tone: "ember", guidance: "Rest is the session today. Nothing expires, and no XP is lost.", restRecommended, consecutiveActive: consecutive };
}

export function weeklyActivity(sessions: ActivitySession[], weeks = 4) {
  const buckets: { label: string; minutes: number; sessions: number }[] = [];
  const now = new Date();
  for (let w = weeks - 1; w >= 0; w -= 1) {
    const end = new Date(now.getTime() - w * 7 * 86_400_000);
    const start = new Date(end.getTime() - 7 * 86_400_000);
    const inRange = sessions.filter((s) => {
      const d = new Date(s.startedAt).getTime();
      return d > start.getTime() && d <= end.getTime();
    });
    buckets.push({
      label: w === 0 ? "This week" : `${w}w ago`,
      minutes: Math.round(inRange.reduce((sum, s) => sum + s.durationSeconds, 0) / 60),
      sessions: inRange.length,
    });
  }
  return buckets;
}

export function progressInsights(
  sessions: ActivitySession[],
  completedQuests: number,
  restDates: string[],
) {
  const weeks = weeklyActivity(sessions, 4);
  const thisWeek = weeks[weeks.length - 1]?.minutes ?? 0;
  const lastWeek = weeks[weeks.length - 2]?.minutes ?? 0;
  const trend = lastWeek === 0 ? (thisWeek > 0 ? "Building momentum" : "A fresh start") : thisWeek >= lastWeek ? "Holding steady" : "Lighter week — deliberately";
  const counts = sessions.reduce<Record<string, number>>((acc, s) => {
    acc[s.type] = (acc[s.type] ?? 0) + 1;
    return acc;
  }, {});
  const topCategory = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]?.replace("-", " ") ?? "learning";
  const activeDays = new Set(sessions.map((s) => s.startedAt.slice(0, 10))).size;
  const trackedDays = Math.max(7, activeDays + restDates.length);
  const consistency = Math.round((activeDays / trackedDays) * 100);
  return {
    trend,
    topCategory,
    consistency: Math.min(100, consistency),
    questPace: completedQuests,
    suggestedFocus: restDates.length < 2 ? "recovery" : "exploration",
  };
}

export function lastNDays(days: number, seed = new Date()) {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(seed.getFullYear(), seed.getMonth(), seed.getDate() - i);
    out.push(dateKey(d));
  }
  return out;
}
