import type { ThemeMode } from "./theme";

export type { ThemeMode };

export type QuestCategory =
  | "daily"
  | "weekly"
  | "learning"
  | "movement"
  | "wellness"
  | "exploration"
  | "community";

/** Difficulty describes guidance level, never exercise intensity or volume. */
export type QuestDifficulty = "gentle" | "light" | "balanced";

export type QuestState = "available" | "active" | "completed" | "expired";

export interface Quest {
  id: string;
  title: string;
  description: string;
  category: QuestCategory;
  difficulty: QuestDifficulty;
  xpReward: number;
  durationMinutes: number;
  icon: string;
  instructions: string[];
  safetyNote?: string;
  schedule: "daily" | "weekly" | "once";
  cooldownHours?: number;
  tags: string[];
}

export interface UserQuest {
  questId: string;
  state: QuestState;
  startedAt?: string;
  completedAt?: string;
  expiresAt?: string;
}

export type ActivityType =
  | "walk"
  | "mobility"
  | "strength-learning"
  | "cardio-learning"
  | "flexibility"
  | "balance"
  | "recovery"
  | "wellness"
  | "learning";

export interface ActivitySession {
  id: string;
  type: ActivityType;
  title: string;
  durationSeconds: number;
  startedAt: string;
  endedAt: string;
  source: "timer" | "manual";
  note?: string;
}

export interface XPTransaction {
  id: string;
  amount: number;
  reason: string;
  referenceId?: string;
  createdAt: string;
  dateKey: string;
}

export type AchievementRarity = "common" | "uncommon" | "rare" | "legendary";

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: AchievementRarity;
  rewardXp: number;
  criteria: { metric: AchievementMetric; target: number };
}

export type AchievementMetric =
  | "questsCompleted"
  | "learningSessions"
  | "categoriesExplored"
  | "communityContributions"
  | "restDays"
  | "sessionsRecorded"
  | "level"
  | "challengesJoined";

export interface UserAchievement {
  achievementId: string;
  unlockedAt: string;
}

export type CosmeticKind =
  | "avatarStyle" | "outfit" | "accessory" | "aura" | "expression" | "backdrop" | "theme";

export interface Cosmetic {
  id: string;
  name: string;
  kind: CosmeticKind;
  color: string;
  icon: string;
  unlock: { type: "free" | "level" | "achievement" | "plus"; value?: number | string };
  premium: boolean;
}

export interface AvatarConfig {
  style: string;
  outfit: string;
  accessory: string;
  aura: string;
  expression: string;
  backdrop: string;
  theme: string;
}

export interface Friend {
  id: string;
  username: string;
  level: number;
  avatar: AvatarConfig;
  status: "online" | "resting" | "offline";
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  category: QuestCategory;
  goal: number;
  progress: number;
  endsAt: string;
  joined: boolean;
  icon: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorLevel: number;
  kind: "achievement" | "quest" | "learning" | "message";
  body: string;
  createdAt: string;
  reactions: Record<string, string[]>;
  comments: { id: string; authorName: string; body: string; createdAt: string }[];
  hidden?: boolean;
}

export interface AppNotification {
  id: string;
  type: "quest" | "achievement" | "level" | "community" | "summary" | "friend";
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export interface UserPreferences {
  soundEnabled: boolean;
  reducedMotion: boolean;
  quietHours: boolean;
  notifications: {
    quests: boolean;
    achievements: boolean;
    community: boolean;
    friends: boolean;
    summary: boolean;
  };
  privacy: {
    publicProfile: boolean;
    showActivity: boolean;
    showAchievements: boolean;
    allowFriendRequests: boolean;
    locationSharing: boolean;
    restrictedMode: boolean;
  };
  accessibilityNeeds: string[];
  theme: ThemeMode;
}

export interface TrainingProfile {
  goal: "strength" | "muscle" | "conditioning";
  equipment: "none" | "home" | "gym";
  daysPerWeek: number;
  sessionMinutes: number;
  unit: "kg" | "lb";
  defaultRestSeconds: number;
  weightIncrement: number;
  autoRestTimer: boolean;
  trainingDays: string[];
}

export interface Subscription {
  plan: "free" | "plus";
  status: "inactive" | "active" | "trialing" | "past_due";
  renewsAt?: string;
  provider: "none" | "stripe";
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  joinedAt: string;
  avatar: AvatarConfig;
  totalXp: number;
  bio: string;
}

export interface CoachPlan {
  days: number;
  minutes: number;
  focus: string[];
  entries: { day: string; label: string; questId?: string; rest?: boolean }[];
  savedAt: string;
}

export interface LevelUpEvent {
  level: number;
  title: string;
  unlockedCosmetics: Cosmetic[];
  at: string;
}

export interface GameStats {
  questsCompleted: number;
  learningSessions: number;
  categoriesExplored: string[];
  communityContributions: number;
  restDays: number;
  sessionsRecorded: number;
  challengesJoined: number;
}
