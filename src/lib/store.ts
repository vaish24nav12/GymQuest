"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { WorkoutSettings, BodyMetrics, WeightLog, Unit, DefaultMode } from "./settings";
import { WORKOUT_SETTINGS_DEFAULTS, BODY_METRICS_DEFAULTS, normalizeWorkoutSettings, normalizeBodyMetrics, clampPrepTimerSeconds, clampRestTimerSeconds } from "./settings";
import type {
  ActivityType,
  AppNotification,
  AvatarConfig,
  Challenge,
  CommunityPost,
  Cosmetic,
  Friend,
  LevelUpEvent,
  Quest,
  Subscription,
  UserAchievement,
  UserPreferences,
  UserProfile,
  UserQuest,
  XPTransaction,
  CoachPlan,
  TrainingProfile,
} from "./types";
import { PREBUILT_PLANS, type WorkoutPlan, type WorkoutSession, type WorkoutSet } from "./workouts";
import { normalizeTheme } from "./theme";
import { createOperation, loadQueue, saveQueue, processQueue, executeOperation } from "./offline-sync";
import {
  buildLevelUpEvent,
  cappedXp,
  computeLevel,
  computeStreak,
  dateKey,
  evaluateAchievements,
  statsFrom,
} from "./game";
import {
  DEMO_ACHIEVEMENTS,
  DEMO_CHALLENGES,
  DEMO_COSMETICS,
  DEMO_FRIENDS,
  DEMO_POSTS,
  DEMO_QUESTS,
  demoHistory,
} from "./demo-data";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const DEMO_AVATAR: AvatarConfig = {
  style: "c-style-1",
  outfit: "c-outfit-1",
  accessory: "c-acc-1",
  aura: "c-aura-1",
  expression: "e-calm",
  backdrop: "b-dusk",
  theme: "midnight",
};

const DEFAULT_PREFERENCES: UserPreferences = {
  soundEnabled: true,
  reducedMotion: false,
  quietHours: true,
  notifications: { quests: true, achievements: true, community: true, friends: true, summary: false },
  privacy: {
    publicProfile: false,
    showActivity: false,
    showAchievements: true,
    allowFriendRequests: true,
    locationSharing: false,
    restrictedMode: false,
  },
  accessibilityNeeds: [],
  theme: "system",
};

const { sessions: seedSessions, transactions: seedTransactions } = demoHistory();

const seedCompleted = DEMO_QUESTS.slice(0, 6).map((q, i) => ({
  questId: q.id,
  state: "completed" as const,
  completedAt: new Date(Date.now() - (13 - i * 2) * 86_400_000).toISOString(),
}));

function initialState() {
  const history = demoHistory();
  return {
    isAuthenticated: true,
    isDemo: true,
    user: {
      id: "demo-user",
      username: "Trainee",
      email: "demo@gymquest.local",
      joinedAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
      avatar: { ...DEMO_AVATAR },
      totalXp: history.transactions.reduce((s, t) => s + t.amount, 0),
      bio: "Exploring healthier habits, one small quest at a time.",
    } satisfies UserProfile,
    quests: DEMO_QUESTS,
    userQuests: DEMO_QUESTS.map((q, i): UserQuest => {
      const done = seedCompleted.find((entry) => entry.questId === q.id);
      if (done) return done;
      if (i === 6) return { questId: q.id, state: "active", startedAt: new Date().toISOString() };
      return { questId: q.id, state: "available" };
    }),
    sessions: history.sessions,
    transactions: history.transactions,
    unlockedAchievements: [] as UserAchievement[],
    ownedCosmetics: ["c-style-1", "c-outfit-1", "c-acc-1", "c-aura-1", "e-calm", "e-cheer", "b-dusk"],
    restDates: [dateKey(new Date(Date.now() - 8 * 86_400_000))],
    friends: DEMO_FRIENDS,
    posts: DEMO_POSTS,
    challenges: DEMO_CHALLENGES,
    notifications: [
      {
        id: uid(),
        type: "quest",
        title: "New quests are ready",
        body: "A gentle movement quest and a learning quest are available today.",
        createdAt: new Date().toISOString(),
        read: false,
      },
    ] as AppNotification[],
    blockedUserIds: [] as string[],
    preferences: { ...DEFAULT_PREFERENCES },
    recommender: { availableMinutes: 15, favoriteCategories: ["movement", "learning"], recovering: false, experience: "new" as const },
    subscription: { plan: "free", status: "inactive", provider: "none" } satisfies Subscription,
    levelUp: null as LevelUpEvent | null,
    xpGain: null as { id: string; amount: number; reason: string } | null,
    onboardingDone: false,
    savedQuestIds: [] as string[],
    savedExerciseIds: [] as string[],
    joinedTeamIds: [] as string[],
    coachPlan: null as CoachPlan | null,
    coachHistory: [] as CoachPlan[],
    workoutSessions: [] as WorkoutSession[],
    workoutPlans: PREBUILT_PLANS as WorkoutPlan[],
    activePlanId: "strength-foundation" as string | null,
    trainingProfile: {
      goal: "strength",
      equipment: "gym",
      daysPerWeek: 4,
      sessionMinutes: 60,
      unit: "kg",
      defaultRestSeconds: 90,
      weightIncrement: 2.5,
      autoRestTimer: true,
      trainingDays: ["Mon", "Tue", "Thu", "Fri"],
    } as TrainingProfile,
    communityContributions: 0,
    workoutSettings: { ...WORKOUT_SETTINGS_DEFAULTS },
    bodyMetrics: { ...BODY_METRICS_DEFAULTS },
    weightLogs: [] as WeightLog[],
    restTimer: { active: false, endsAt: null as number | null, totalSeconds: 0, label: undefined as string | undefined },
  };
}

type PrefKey = keyof UserPreferences;
type PartialPrefs = Partial<Pick<UserPreferences, PrefKey>>;

interface GymState {
  isAuthenticated: boolean;
  isDemo: boolean;
  user: UserProfile;
  quests: Quest[];
  userQuests: UserQuest[];
  sessions: import("./types").ActivitySession[];
  transactions: XPTransaction[];
  unlockedAchievements: UserAchievement[];
  ownedCosmetics: string[];
  restDates: string[];
  friends: Friend[];
  posts: CommunityPost[];
  challenges: Challenge[];
  notifications: AppNotification[];
  blockedUserIds: string[];
  preferences: UserPreferences;
  recommender: { availableMinutes: number; favoriteCategories: string[]; recovering: boolean; experience: "new" | "some" | "confident" };
  subscription: Subscription;
  levelUp: LevelUpEvent | null;
  xpGain: { id: string; amount: number; reason: string } | null;
  onboardingDone: boolean;
  savedQuestIds: string[];
  savedExerciseIds: string[];
  joinedTeamIds: string[];
  coachPlan: CoachPlan | null;
  coachHistory: CoachPlan[];
  workoutSessions: WorkoutSession[];
  workoutPlans: WorkoutPlan[];
  activePlanId: string | null;
  trainingProfile: TrainingProfile;
  communityContributions: number;

  signInDemo: (username: string) => void;
  signOut: () => void;
  startQuest: (id: string) => void;
  completeQuest: (id: string) => void;
  abandonQuest: (id: string) => void;
  recordActivity: (type: ActivityType, title: string, seconds: number, note?: string) => void;
  declareRestDay: () => void;
  equipCosmetic: (id: string) => void;
  purchaseCosmetic: (id: string) => void;
  updatePreferences: (patch: PartialPrefs) => void;
  updatePrivacy: (patch: Partial<UserPreferences["privacy"]>) => void;
  updateNotificationPrefs: (patch: Partial<UserPreferences["notifications"]>) => void;
  updateRecommender: (patch: Partial<GymState["recommender"]>) => void;
  updateProfile: (patch: Partial<Pick<UserProfile, "username" | "bio">>) => void;
  logSet: (set: Omit<WorkoutSet, "id" | "completedAt">) => void;
  savePlan: (plan: WorkoutPlan) => void;
  setActivePlan: (id: string | null) => void;
  updateTrainingProfile: (patch: Partial<TrainingProfile>) => void;
  // Settings Parity
  workoutSettings: WorkoutSettings;
  bodyMetrics: BodyMetrics;
  weightLogs: WeightLog[];
  updateWorkoutSettings: (patch: Partial<WorkoutSettings>) => void;
  updateBodyMetrics: (patch: Partial<BodyMetrics>) => void;
  addWeightLog: (weightKg: number, unit?: Unit, date?: string) => void;
  removeWeightLog: (id: string) => void;
  setUnits: (unit: Unit) => void;
  setDefaultMode: (mode: DefaultMode) => void;
  restoreBackup: (data: Record<string, unknown>) => void;
  // Global persistent rest timer (survives tab switches; component renders across routes)
  restTimer: { active: boolean; endsAt: number | null; totalSeconds: number; label?: string };
  startRestTimer: (seconds: number, label?: string) => void;
  restTimerAddSeconds: (deltaSeconds: number) => void;
  restTimerSkip: () => void;
  addPost: (body: string, kind: CommunityPost["kind"]) => void;
  reactToPost: (postId: string, emoji: string) => void;
  addComment: (postId: string, body: string) => void;
  reportContent: (postId: string) => void;
  blockUser: (userId: string) => void;
  toggleFriend: (id: string, suggestion?: { username: string; level: number }) => void;
  joinChallenge: (id: string) => void;
  advanceChallenge: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissLevelUp: () => void;
  clearXpGain: () => void;
  completeOnboarding: () => void;
  toggleSavedQuest: (id: string) => void;
  toggleSavedExercise: (id: string) => void;
  hydrateFromCloud: () => Promise<void>;
  toggleTeam: (id: string) => void;
  saveCoachPlan: (plan: CoachPlan) => void;
  setSubscription: (subscription: Subscription) => void;
  exportData: () => string;
  resetAccount: () => void;
}

/** Shared reward pipeline: one place for XP caps, achievements and level-ups. */
function applyRewards(
  state: GymState,
  transactions: XPTransaction[],
  reason: string,
  referenceId?: string,
): Partial<GymState> {
  const award = cappedXp(18, transactions);
  if (award > 0) {
    transactions.push({
      id: uid(),
      amount: award,
      reason,
      referenceId,
      createdAt: new Date().toISOString(),
      dateKey: dateKey(),
    });
  }

  const stats = statsFrom(
    state.userQuests,
    state.sessions,
    transactions,
    state.communityContributions + 1,
    state.challenges.filter((c) => c.joined).length,
    state.restDates.length,
    state.quests,
  );
  const levelBefore = computeLevel(state.user.totalXp).level;
  const allAchievementIds = DEMO_ACHIEVEMENTS.map((a) => a.id);
  const earned = evaluateAchievements(DEMO_ACHIEVEMENTS, stats, levelBefore + 1);
  const fresh = earned.filter((id) => !state.unlockedAchievements.some((u) => u.achievementId === id));
  const unlockedAchievements = [
    ...state.unlockedAchievements,
    ...fresh.map((id) => ({ achievementId: id, unlockedAt: new Date().toISOString() })),
  ];

  fresh.forEach((id) => {
    const achievement = DEMO_ACHIEVEMENTS.find((a) => a.id === id);
    if (!achievement) return;
    const bonus = cappedXp(achievement.rewardXp, transactions);
    if (bonus > 0) {
      transactions.push({
        id: uid(),
        amount: bonus,
        reason: `Achievement: ${achievement.name}`,
        referenceId: id,
        createdAt: new Date().toISOString(),
        dateKey: dateKey(),
      });
    }
  });

  const totalXp = transactions.reduce((sum, t) => sum + t.amount, 0);
  const level = computeLevel(totalXp).level;
  const levelUp = buildLevelUpEvent(levelBefore, level, DEMO_COSMETICS, allAchievementIds);
  const notifications = [...state.notifications];

  fresh.forEach((id) => {
    const achievement = DEMO_ACHIEVEMENTS.find((a) => a.id === id);
    if (achievement) {
      notifications.unshift({
        id: uid(),
        type: "achievement",
        title: `Achievement unlocked: ${achievement.name}`,
        body: achievement.description,
        createdAt: new Date().toISOString(),
        read: false,
      });
    }
  });
  if (levelUp) {
    notifications.unshift({
      id: uid(),
      type: "level",
      title: `Level ${levelUp.level} reached`,
      body: `You are now a ${levelUp.title}.`,
      createdAt: new Date().toISOString(),
      read: false,
    });
  }

  return {
    transactions,
    unlockedAchievements,
    user: { ...state.user, totalXp },
    levelUp: levelUp ?? state.levelUp,
    xpGain: award > 0 ? { id: uid(), amount: award, reason } : state.xpGain,
    notifications,
  };
}

export const useGymStore = create<GymState>()(
  persist(
    (set, get) => ({
      ...initialState(),

      signInDemo: (username) =>
        set((s) => ({
          isAuthenticated: true,
          isDemo: true,
          user: { ...s.user, username: username.trim() || "Trainee" },
        })),
      signOut: () => {
        // Clear pending sync queue to prevent cross-user upload.
        void (async () => {
          const { clearQueue } = await import("./offline-sync");
          await clearQueue();
        })();
        set({ isAuthenticated: false });
      },

      startQuest: (id) =>
        set((s) => ({
          userQuests: s.userQuests.some((q) => q.questId === id)
            ? s.userQuests.map((q) =>
                q.questId === id && (q.state === "available" || q.state === "expired")
                  ? { ...q, state: "active" as const, startedAt: new Date().toISOString() }
                  : q,
              )
            : [...s.userQuests, { questId: id, state: "active" as const, startedAt: new Date().toISOString() }],
        })),

      completeQuest: (id) =>
        set((s) => {
          const quest = s.quests.find((q) => q.id === id);
          const entry = s.userQuests.find((q) => q.questId === id);
          if (!quest || entry?.state === "completed") return s;
          const now = new Date().toISOString();
          const userQuests: UserQuest[] = entry
            ? s.userQuests.map((q) => q.questId === id ? { ...q, state: "completed" as const, completedAt: now } : q)
            : [...s.userQuests, { questId: id, state: "completed", completedAt: now }];
          const transactions = [...s.transactions];
          const rewards = applyRewards({ ...s, userQuests }, transactions, `Quest: ${quest.title}`, id);
          const capped = transactions.length > s.transactions.length;
          return {
            ...rewards,
            userQuests,
            notifications: [
              {
                id: uid(),
                type: "quest",
                title: `Quest complete: ${quest.title}`,
                body: capped
                  ? "Nice work. The daily XP cap has been reached, but the quest still counts."
                  : "Progress recorded. Rest is always part of the plan.",
                createdAt: new Date().toISOString(),
                read: false,
              },
              ...(rewards.notifications ?? []),
            ],
          };
        }),

      abandonQuest: (id) =>
        set((s) => ({
          userQuests: s.userQuests.map((q) =>
            q.questId === id && q.state === "active"
              ? { ...q, state: "available", startedAt: undefined }
              : q,
          ),
        })),

      recordActivity: (type, title, seconds, note) =>
        set((s) => {
          const now = new Date();
          const session = {
            id: uid(),
            type,
            title,
            durationSeconds: Math.max(0, Math.min(seconds, 3 * 3600)),
            startedAt: new Date(now.getTime() - seconds * 1000).toISOString(),
            endedAt: now.toISOString(),
            source: "manual" as const,
            note,
          };
          const sessions = [session, ...s.sessions];
          const transactions = [...s.transactions];
          const rewards = applyRewards({ ...s, sessions }, transactions, `Activity: ${title}`, session.id);
          return { ...rewards, sessions };
        }),

      declareRestDay: () =>
        set((s) => {
          if (s.restDates.includes(dateKey())) return s;
          const restDates = [...s.restDates, dateKey()];
          const transactions = [...s.transactions];
          const rewards = applyRewards({ ...s, restDates }, transactions, "Rest day recorded");
          return {
            ...rewards,
            restDates,
            notifications: [
              {
                id: uid(),
                type: "summary",
                title: "Rest day recorded",
                body: "Recovery is part of a balanced routine. No XP penalty applied.",
                createdAt: new Date().toISOString(),
                read: false,
              },
              ...(rewards.notifications ?? []),
            ],
          };
        }),

      equipCosmetic: (id) =>
        set((s) => {
          const cosmetic = DEMO_COSMETICS.find((c) => c.id === id);
          if (!cosmetic || !s.ownedCosmetics.includes(id)) return s;
          if (cosmetic.kind === "theme") {
            // Theme cosmetics now map onto the real light/dark appearances.
            return { preferences: { ...s.preferences, theme: "dark" } };
          }
          const field = (cosmetic.kind === "avatarStyle" ? "style" : cosmetic.kind) as keyof AvatarConfig;
          return { user: { ...s.user, avatar: { ...s.user.avatar, [field]: id } } };
        }),

      purchaseCosmetic: (id) =>
        set((s) => {
          const cosmetic = DEMO_COSMETICS.find((c) => c.id === id);
          if (!cosmetic || s.ownedCosmetics.includes(id)) return s;
          if (cosmetic.premium) {
            if (s.subscription.plan !== "plus") {
              return {
                notifications: [
                  {
                    id: uid(),
                    type: "community",
                    title: "GymQuest Plus required",
                    body: "This is a cosmetic-only item. XP and progress are never for sale.",
                    createdAt: new Date().toISOString(),
                    read: false,
                  },
                  ...s.notifications,
                ],
              };
            }
          } else {
            const unlocked =
              cosmetic.unlock.type === "level"
                ? computeLevel(s.user.totalXp).level >= Number(cosmetic.unlock.value)
                : cosmetic.unlock.type === "achievement"
                  ? s.unlockedAchievements.some((a) => a.achievementId === cosmetic.unlock.value)
                  : true;
            if (!unlocked) return s;
          }
          return {
            ownedCosmetics: [...s.ownedCosmetics, id],
            notifications: [
              {
                id: uid(),
                type: "achievement",
                title: `${cosmetic.name} added to your inventory`,
                body: "Cosmetic only — no gameplay advantage.",
                createdAt: new Date().toISOString(),
                read: false,
              },
              ...s.notifications,
            ],
          };
        }),

      updatePreferences: (patch) => {
        set((s) => ({ preferences: { ...s.preferences, ...patch } }));
        if (!get().isDemo) {
          void fetch("/api/preferences", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          }).catch(() => {});
        }
      },
      updatePrivacy: (patch) =>
        set((s) => ({ preferences: { ...s.preferences, privacy: { ...s.preferences.privacy, ...patch } } })),
      updateNotificationPrefs: (patch) =>
        set((s) => ({
          preferences: { ...s.preferences, notifications: { ...s.preferences.notifications, ...patch } },
        })),
      updateRecommender: (patch) => set((s) => ({ recommender: { ...s.recommender, ...patch } })),
      updateProfile: (patch) => set((s) => ({ user: { ...s.user, ...patch } })),
      logSet: (input) => {
        const now = new Date().toISOString();
        const s = get();
        const newSet: WorkoutSet = { ...input, id: uid(), completedAt: now };
        const sessions = [...s.workoutSessions];
        const today = dateKey();
        let session = sessions.find((x) => x.id.startsWith("live-") && x.startedAt.slice(0, 10) === today);
        if (!session) { session = { id: `live-${uid()}`, startedAt: now, endedAt: now, sets: [] }; sessions.unshift(session); }
        session.sets.push(newSet);
        session.endedAt = now;
        const transactions = [...s.transactions];
        const award = cappedXp(4, transactions);
        if (award > 0) transactions.push({ id: uid(), amount: award, reason: `Set: ${newSet.exerciseName}`, createdAt: now, dateKey: today });
        const result = { workoutSessions: sessions, transactions, user: { ...s.user, totalXp: transactions.reduce((sum, t) => sum + t.amount, 0) } };
        set(result);
        // Cloud sync via persistent queue (no-op in demo mode).
        if (!get().isDemo) {
          void (async () => {
            const { createWorkoutSessionOperation, createExerciseHistoryOperation, loadQueue, saveQueue, processQueue, executeOperation } = await import("./offline-sync");
            const queue = await loadQueue();
            queue.push(createWorkoutSessionOperation({ title: session.id, sets: session.sets, startedAt: session.startedAt, endedAt: session.endedAt, source: "manual" }, get().user.id));
            queue.push(createExerciseHistoryOperation({ exerciseId: newSet.exerciseId, sets: 1, reps: newSet.reps, weight: newSet.weight, unit: "kg", sessionId: session.id }, get().user.id));
            await saveQueue(queue);
            await processQueue(await loadQueue(), executeOperation);
          })();
        }
      },
      savePlan: (plan) => {
        set((s) => ({ workoutPlans: [plan, ...s.workoutPlans.filter((p) => p.id !== plan.id)] }));
        if (!get().isDemo) {
          void fetch("/api/routines", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: plan.id, name: plan.name, description: plan.goal, exercises: plan.days }),
          }).catch(() => {});
        }
      },
      setActivePlan: (activePlanId) => set({ activePlanId }),
      updateTrainingProfile: (patch) => set((s) => ({ trainingProfile: { ...s.trainingProfile, ...patch } })),
      updateWorkoutSettings: (patch) =>
        set((s) => ({ workoutSettings: normalizeWorkoutSettings({ ...s.workoutSettings, ...patch }) })),
      updateBodyMetrics: (patch) => {
        set((s) => ({ bodyMetrics: normalizeBodyMetrics({ ...s.bodyMetrics, ...patch }) }));
      },
      addWeightLog: (weightKg, unit = "kg", date = new Date().toISOString()) =>
        set((s) => {
          const log: WeightLog = { id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, date, weightKg, unit };
          const weightLogs = [...s.weightLogs, log].sort((a, b) => a.date.localeCompare(b.date));
          return { weightLogs, bodyMetrics: { ...s.bodyMetrics, weightKg } };
        }),
      removeWeightLog: (id) => set((s) => ({ weightLogs: s.weightLogs.filter((log) => log.id !== id) })),
      startRestTimer: (seconds, label) => {
        const totalSeconds = Math.max(1, Math.round(seconds));
        set({ restTimer: { active: true, endsAt: Date.now() + totalSeconds * 1000, totalSeconds, label } });
      },
      restTimerAddSeconds: (deltaSeconds) =>
        set((s) => s.restTimer.active && s.restTimer.endsAt !== null
          ? { restTimer: { ...s.restTimer, endsAt: s.restTimer.endsAt + deltaSeconds * 1000, totalSeconds: Math.max(1, s.restTimer.totalSeconds + deltaSeconds) } }
          : s),
      restTimerSkip: () => set({ restTimer: { active: false, endsAt: null, totalSeconds: 0, label: undefined } }),
      setUnits: (unit) => set((s) => ({ workoutSettings: { ...s.workoutSettings, units: unit }, trainingProfile: { ...s.trainingProfile, unit: unit === "lbs" ? "lb" : "kg" } })),
      setDefaultMode: (mode) => set((s) => ({ workoutSettings: { ...s.workoutSettings, defaultMode: mode } })),
      restoreBackup: (data) => set(() => {
        const safe = data ?? {};
        const restored: Record<string, unknown> = { ...safe };
        if (restored.workoutSettings) restored.workoutSettings = normalizeWorkoutSettings(restored.workoutSettings);
        if (restored.bodyMetrics) restored.bodyMetrics = normalizeBodyMetrics(restored.bodyMetrics);
        if (!Array.isArray(restored.weightLogs)) restored.weightLogs = [];
        delete restored.levelUp; delete restored.xpGain;
        return restored;
      }),

      addPost: (body, kind) =>
        set((s) => ({
          communityContributions: s.communityContributions + 1,
          posts: [
            {
              id: uid(),
              authorId: s.user.id,
              authorName: s.user.username,
              authorLevel: computeLevel(s.user.totalXp).level,
              kind,
              body: body.trim().slice(0, 600),
              createdAt: new Date().toISOString(),
              reactions: {},
              comments: [],
            },
            ...s.posts,
          ],
        })),
      reactToPost: (postId, emoji) =>
        set((s) => ({
          posts: s.posts.map((p) => {
            if (p.id !== postId) return p;
            const users = p.reactions[emoji] ?? [];
            const has = users.includes(s.user.id);
            return {
              ...p,
              reactions: {
                ...p.reactions,
                [emoji]: has ? users.filter((u) => u !== s.user.id) : [...users, s.user.id],
              },
            };
          }),
        })),
      addComment: (postId, body) =>
        set((s) => ({
          communityContributions: s.communityContributions + 1,
          posts: s.posts.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  comments: [
                    ...p.comments,
                    {
                      id: uid(),
                      authorName: s.user.username,
                      body: body.trim().slice(0, 300),
                      createdAt: new Date().toISOString(),
                    },
                  ],
                }
              : p,
          ),
        })),
      reportContent: (postId) =>
        set((s) => ({
          posts: s.posts.map((p) => (p.id === postId ? { ...p, hidden: true } : p)),
          notifications: [
            {
              id: uid(),
              type: "community",
              title: "Report received",
              body: "Thank you. The post is now hidden from your feed on this device.",
              createdAt: new Date().toISOString(),
              read: false,
            },
            ...s.notifications,
          ],
        })),
      blockUser: (userId) =>
        set((s) => ({
          blockedUserIds: [...new Set([...s.blockedUserIds, userId])],
          friends: s.friends.filter((f) => f.id !== userId),
          posts: s.posts.filter((p) => p.authorId !== userId),
        })),
      toggleFriend: (id, suggestion) =>
        set((s) => ({
          friends: s.friends.some((f) => f.id === id)
            ? s.friends.filter((f) => f.id !== id)
            : [
                ...s.friends,
                DEMO_FRIENDS.find((f) => f.id === id) ?? {
                  id,
                  username: suggestion?.username ?? "Trainee",
                  level: suggestion?.level ?? 1,
                  avatar: { ...DEMO_AVATAR },
                  status: "offline" as const,
                },
              ],
        })),
      joinChallenge: (id) =>
        set((s) => ({
          challenges: s.challenges.map((c) => (c.id === id ? { ...c, joined: true } : c)),
        })),
      advanceChallenge: (id) =>
        set((s) => ({
          challenges: s.challenges.map((c) =>
            c.id === id ? { ...c, progress: Math.min(c.goal, c.progress + 1) } : c,
          ),
        })),

      markNotificationRead: (id) =>
        set((s) => ({
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),
      markAllNotificationsRead: () =>
        set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      dismissLevelUp: () => set({ levelUp: null }),
      clearXpGain: () => set({ xpGain: null }),
      completeOnboarding: () => set({ onboardingDone: true }),
      toggleSavedQuest: (id) =>
        set((s) => ({
          savedQuestIds: s.savedQuestIds.includes(id)
            ? s.savedQuestIds.filter((x) => x !== id)
            : [...s.savedQuestIds, id],
        })),
      toggleSavedExercise: (id) => {
        const currentlySaved = get().savedExerciseIds.includes(id);
        const nextSaved = !currentlySaved;
        set((s) => ({
          savedExerciseIds: currentlySaved
            ? s.savedExerciseIds.filter((x) => x !== id)
            : [...s.savedExerciseIds, id],
        }));
        // Cloud sync (no-op in demo mode). Uses a persistent queue with retries.
        if (!get().isDemo) {
          void (async () => {
            const op = createOperation(id, nextSaved, get().user.id);
            const queue = await loadQueue();
            queue.push(op);
            await saveQueue(queue);
            const executor = async (o: typeof op) => executeOperation(o);
            await processQueue(await loadQueue(), executor);
          })();
        }
      },
      hydrateFromCloud: async () => {
        if (get().isDemo) return;
        try {
          // Saved exercises
          const savedRes = await fetch("/api/saved-exercises");
          if (savedRes.ok) {
            const data = await savedRes.json();
            if (Array.isArray(data.saved)) {
              set({ savedExerciseIds: data.saved });
            }
          }
          // Preferences
          const prefsRes = await fetch("/api/preferences");
          if (prefsRes.ok) {
            const data = await prefsRes.json();
            if (data.preferences) {
              const p = data.preferences;
              set((s) => ({
                preferences: {
                  ...s.preferences,
                  theme: (p.theme as typeof s.preferences.theme) ?? s.preferences.theme,
                  soundEnabled: p.sound_enabled ?? s.preferences.soundEnabled,
                  reducedMotion: p.reduced_motion ?? s.preferences.reducedMotion,
                  quietHours: p.quiet_hours ?? s.preferences.quietHours,
                },
              }));
            }
          }
          // Routines
          const routinesRes = await fetch("/api/routines");
          if (routinesRes.ok) {
            const data = await routinesRes.json();
            if (Array.isArray(data.routines) && data.routines.length > 0) {
              // Merge: keep local routines not in cloud, add cloud routines.
              set((s) => {
                const cloudIds = new Set(data.routines.map((r: { id: string }) => r.id));
                const localOnly = s.workoutPlans.filter((p) => !cloudIds.has(p.id));
                // Cloud routines are stored as personal_routines; map to WorkoutPlan shape is lossy, so only hydrate ids/names.
                return s;
              });
            }
          }
        } catch {
          // Hydration is best-effort; local state remains.
        }
      },
      toggleTeam: (id) =>
        set((s) => ({
          joinedTeamIds: s.joinedTeamIds.includes(id)
            ? s.joinedTeamIds.filter((x) => x !== id)
            : [...s.joinedTeamIds, id],
        })),
      saveCoachPlan: (plan) =>
        set((s) => ({
          coachPlan: plan,
          coachHistory: [plan, ...s.coachHistory].slice(0, 8),
        })),
      setSubscription: (subscription) => set({ subscription }),

      exportData: () => JSON.stringify(get(), null, 2),
      resetAccount: () => set({ ...initialState(), levelUp: null }),
    }),
    {
      name: "gymquest-demo-v1",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      migrate: (persisted) => {
        const state = persisted as { preferences?: { theme?: unknown } } | undefined;
        if (state?.preferences) state.preferences.theme = normalizeTheme(state.preferences.theme);
        return state as never;
      },
      partialize: (state) => {
        const { levelUp: _levelUp, xpGain: _xpGain, ...rest } = state;
        return rest;
      },
    },
  ),
);

export const useStreak = () => {
  const sessions = useGymStore((s) => s.sessions);
  const userQuests = useGymStore((s) => s.userQuests);
  const restDates = useGymStore((s) => s.restDates);
  return computeStreak([
    ...sessions.map((s) => s.startedAt),
    ...userQuests.filter((q) => q.state === "completed" && q.completedAt).map((q) => q.completedAt!),
    ...restDates,
  ]);
};

export const useLevel = () => {
  const totalXp = useGymStore((s) => s.user.totalXp);
  return computeLevel(totalXp);
};

// Drain the offline sync queue on reconnect (client only).
if (typeof window !== "undefined") {
  const drain = () => {
    if (!navigator.onLine) return;
    void (async () => {
      const { loadQueue, processQueue, executeOperation } = await import("./offline-sync");
      const queue = await loadQueue();
      if (queue.length === 0) return;
      await processQueue(queue, executeOperation);
    })();
  };
  window.addEventListener("online", drain);
  // Attempt a drain on initial load.
  setTimeout(drain, 2000);
}

