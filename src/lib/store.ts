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
import { EXERCISE_GUIDES, PREBUILT_PLANS, type WorkoutPlan, type WorkoutSession, type WorkoutSet } from "./workouts";
import { normalizeTheme } from "./theme";
import { createOperation, createPreferenceOperation, createRoutineOperation, createWorkoutSessionOperation, createExerciseHistoryOperation, clearQueue, loadQueue, saveQueue, processQueue, executeOperation, queueStats, retryFailedOperations, type SyncOperation, type SyncStatus } from "./offline-sync";
import { mergeSessions, mergeSavedExercises, mergePreferences, mergeRoutines, pendingKeysFromQueue, sessionsFromHistory, sessionFromRow, type ServerSessionRow, type ServerHistoryRow, type ServerRoutineRow } from "./sync-merge";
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
    deletedRoutineIds: [] as string[],
    sync: { ...INITIAL_SYNC },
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

export interface SyncState {
  status: SyncStatus;
  pending: number;
  failed: number;
  parked: number;
  blocked: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  hydrating: boolean;
  hydratedFor: string | null;
}

const INITIAL_SYNC: SyncState = {
  status: "idle",
  pending: 0,
  failed: 0,
  parked: 0,
  blocked: 0,
  lastSyncedAt: null,
  lastError: null,
  hydrating: false,
  hydratedFor: null,
};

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
  deletedRoutineIds: string[];
  sync: SyncState;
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
  hydrateFromCloud: (options?: { force?: boolean }) => Promise<void>;
  refreshSync: () => Promise<void>;
  flushQueue: () => Promise<void>;
  retryFailedSync: () => Promise<void>;
  setAuthUser: (user: { id: string; email?: string; username?: string }) => void;
  removePlan: (id: string) => void;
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

/** Fetch every page of a paginated list endpoint, with a hard page bound. */
async function fetchPages<T>(
  url: (offset: number) => string,
  key: string,
): Promise<{ rows: T[]; error?: string }> {
  const rows: T[] = [];
  let offset = 0;
  for (let page = 0; page < 10; page += 1) {
    const res = await fetch(url(offset));
    if (!res.ok) return { rows, error: `http_${res.status}` };
    const data = await res.json();
    const batch: T[] = Array.isArray(data?.[key]) ? data[key] : [];
    rows.push(...batch);
    const next = data?.nextOffset;
    if (next === null || next === undefined) break;
    const parsed = Number(next);
    if (!Number.isFinite(parsed) || parsed <= offset) break;
    offset = parsed;
  }
  return { rows };
}

/** Queue stats projected into persisted sync state. */
function syncSnapshot(queue: SyncOperation[], userId: string): Partial<SyncState> {
  const stats = queueStats(queue, userId);
  const status: SyncStatus = stats.failed > 0 ? "error" : stats.pending > 0 ? "idle" : "success";
  return { ...stats, status };
}

const exerciseNameFor = (exerciseId: string) =>
  EXERCISE_GUIDES.find((guide) => guide.id === exerciseId)?.name ?? exerciseId;

/**
 * Queue a preference patch. Preference operations dedupe to one per account, so a new
 * patch is merged into the payload already waiting rather than replacing it.
 */
async function pushPreferencePatch(userId: string, patch: Record<string, unknown>): Promise<void> {
  const queue = await loadQueue();
  const existing = queue.find((op) => op.type === "save-preference" && op.userId === userId);
  const merged = { ...(existing?.payload ?? {}), ...patch };
  const next = queue.filter((op) => op !== existing);
  next.push(createPreferenceOperation(merged, userId));
  await saveQueue(next);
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
          sync: { ...s.sync, hydratedFor: null },
        })),
      signOut: () => {
        // The durable queue is deliberately left in place. It belongs to the account that
        // created it, so signing out parks those operations instead of destroying them.
        // Account-scoped draining (see flushQueue) guarantees they can never be executed
        // under another user's session.
        void (async () => {
          try {
            const { createClient, supabaseConfigured } = await import("./supabase/client");
            if (supabaseConfigured) await createClient()?.auth.signOut();
          } catch {
            // Best effort: local sign-out still completes.
          }
        })();
        set({ ...initialState(), isAuthenticated: false, isDemo: true, levelUp: null });
      },
      setAuthUser: ({ id, email, username }) => {
        const previous = get().user.id;
        set((s) => ({
          isAuthenticated: true,
          isDemo: false,
          user: {
            ...s.user,
            id,
            email: email ?? s.user.email,
            username: username ?? s.user.username,
          },
          sync: { ...s.sync, hydratedFor: previous === id ? s.sync.hydratedFor : null },
        }));
        void get().refreshSync();
      },
      refreshSync: async () => {
        const { user, isDemo, isAuthenticated } = get();
        if (isDemo || !isAuthenticated) {
          set({ sync: { ...INITIAL_SYNC } });
          return;
        }
        const queue = await loadQueue();
        set((s) => ({ sync: { ...s.sync, ...syncSnapshot(queue, user.id) } }));
      },
      flushQueue: async () => {
        const { user, isDemo, isAuthenticated } = get();
        if (isDemo || !isAuthenticated) return;
        const userId = user.id;
        // Placeholder identity: never execute (and never cross-post) until Supabase has
        // given us the real account id.
        if (!userId || userId === "demo-user") {
          set((s) => ({ sync: { ...s.sync, status: "blocked", lastError: "identity_unresolved" } }));
          return;
        }
        const queue = await loadQueue();
        const result = await processQueue(
          queue,
          executeOperation,
          (status) => set((s) => ({ sync: { ...s.sync, status } })),
          { userId },
        );
        set((s) => ({
          sync: {
            ...s.sync,
            ...syncSnapshot(result.queue, userId),
            status: result.status,
            lastSyncedAt: result.status === "success" ? new Date().toISOString() : s.sync.lastSyncedAt,
            lastError:
              result.queue.find((op) => op.userId === userId && op.lastError)?.lastError ?? null,
          },
        }));
      },
      retryFailedSync: async () => {
        const { user } = get();
        const queue = await loadQueue();
        await saveQueue(retryFailedOperations(queue, user.id));
        await get().flushQueue();
      },
      removePlan: (id) => {
        const plan = get().workoutPlans.find((p) => p.id === id);
        set((s) => ({
          workoutPlans: s.workoutPlans.filter((p) => p.id !== id),
          activePlanId: s.activePlanId === id ? null : s.activePlanId,
          deletedRoutineIds: [...new Set([...s.deletedRoutineIds, id])],
        }));
        if (!get().isDemo && plan?.custom) {
          void (async () => {
            const userId = get().user.id;
            const queue = await loadQueue();
            queue.push(
              createRoutineOperation({ clientId: id, deleted: true, updatedAt: new Date().toISOString() }, userId),
            );
            await saveQueue(queue);
            await get().flushQueue();
          })();
        }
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
          void (async () => {
            await pushPreferencePatch(get().user.id, { ...patch });
            await get().flushQueue();
          })();
        }
      },
      updatePrivacy: (patch) => {
        const privacy = { ...get().preferences.privacy, ...patch };
        set((s) => ({ preferences: { ...s.preferences, privacy } }));
        if (!get().isDemo) {
          void (async () => {
            await pushPreferencePatch(get().user.id, { privacy });
            await get().flushQueue();
          })();
        }
      },
      updateNotificationPrefs: (patch) => {
        const notifications = { ...get().preferences.notifications, ...patch };
        set((s) => ({ preferences: { ...s.preferences, notifications } }));
        if (!get().isDemo) {
          void (async () => {
            await pushPreferencePatch(get().user.id, { notifications });
            await get().flushQueue();
          })();
        }
      },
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
        // Cloud sync via the persistent, account-scoped queue (no-op in demo mode).
        if (!get().isDemo) {
          const sessionId = session.id;
          const sessionSets = session.sets;
          const startedAt = session.startedAt;
          const endedAt = session.endedAt;
          const planName = session.planName;
          void (async () => {
            const userId = get().user.id;
            const queue = await loadQueue();
            queue.push(
              createWorkoutSessionOperation(
                {
                  clientId: sessionId,
                  title: planName ?? "Workout",
                  sets: sessionSets,
                  startedAt,
                  endedAt,
                  source: "manual",
                },
                userId,
              ),
            );
            queue.push(
              createExerciseHistoryOperation(
                {
                  clientId: newSet.id,
                  sessionId,
                  exerciseId: newSet.exerciseId,
                  exerciseName: newSet.exerciseName,
                  sets: 1,
                  reps: newSet.reps,
                  weight: newSet.weight,
                  unit: "kg",
                  performedAt: now,
                  completedAt: now,
                },
                userId,
              ),
            );
            await saveQueue(queue);
            await get().flushQueue();
          })();
        }
      },
      savePlan: (plan) => {
        const updatedAt = new Date().toISOString();
        set((s) => ({
          workoutPlans: [{ ...plan, updatedAt }, ...s.workoutPlans.filter((p) => p.id !== plan.id)],
          deletedRoutineIds: s.deletedRoutineIds.filter((id) => id !== plan.id),
        }));
        if (!get().isDemo) {
          void (async () => {
            const userId = get().user.id;
            const queue = await loadQueue();
            queue.push(
              createRoutineOperation(
                {
                  clientId: plan.id,
                  name: plan.name,
                  description: plan.goal,
                  exercises: plan.days,
                  updatedAt,
                },
                userId,
              ),
            );
            await saveQueue(queue);
            await get().flushQueue();
          })();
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
        // Cloud sync (no-op in demo mode). Uses a persistent, account-scoped queue.
        if (!get().isDemo) {
          void (async () => {
            const userId = get().user.id;
            const op = createOperation(id, nextSaved, userId);
            const queue = await loadQueue();
            queue.push(op);
            await saveQueue(queue);
            await get().flushQueue();
          })();
        }
      },
      hydrateFromCloud: async (options) => {
        const { isDemo, isAuthenticated, user } = get();
        if (isDemo || !isAuthenticated) return;
        const userId = user.id;
        // Before Supabase identity is resolved the local id is a placeholder. Never
        // hydrate or write under it, because it would be shared by every account.
        if (!userId || userId === "demo-user") return;
        if (get().sync.hydrating) return;
        if (!options?.force && get().sync.hydratedFor === userId) return;

        set((s) => ({ sync: { ...s.sync, hydrating: true, lastError: null } }));
        const errors: string[] = [];

        // Drain first so operations made on this device are part of the snapshot and
        // so the pending key set below reflects what remains.
        await get().flushQueue();
        const pending = pendingKeysFromQueue(await loadQueue(), userId);

        // Saved exercises — cloud is authoritative for ids with no queued toggle.
        try {
          const res = await fetch("/api/saved-exercises");
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.saved)) {
              set((s) => ({ savedExerciseIds: mergeSavedExercises(s.savedExerciseIds, data.saved as string[], pending) }));
            }
          } else {
            errors.push(`saved_exercises:http_${res.status}`);
          }
        } catch {
          errors.push("saved_exercises:network");
        }

        // Preferences — a queued local write wins over the server copy.
        try {
          const res = await fetch("/api/preferences");
          if (res.ok) {
            const data = await res.json();
            if (data.preferences) {
              set((s) => ({ preferences: mergePreferences(s.preferences, data.preferences as Record<string, unknown>, pending) }));
            }
          } else {
            errors.push(`preferences:http_${res.status}`);
          }
        } catch {
          errors.push("preferences:network");
        }

        // Personal routines — merge by id, honour tombstones and pending writes.
        try {
          const res = await fetch("/api/routines");
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.routines)) {
              set((s) => ({
                workoutPlans: mergeRoutines(
                  s.workoutPlans,
                  data.routines as ServerRoutineRow[],
                  pending,
                  new Set(s.deletedRoutineIds),
                ).items,
              }));
            }
          } else {
            errors.push(`routines:http_${res.status}`);
          }
        } catch {
          errors.push("routines:network");
        }

        // Workout sessions — paginated, union of sets by set id.
        try {
          const { rows, error } = await fetchPages<ServerSessionRow>(
            (offset) => `/api/workout-sessions?limit=200&offset=${offset}`,
            "sessions",
          );
          if (error) {
            errors.push(`workout_sessions:${error}`);
          } else {
            const cloud = rows.map(sessionFromRow);
            set((s) => ({ workoutSessions: mergeSessions(s.workoutSessions, cloud, pending).items }));
          }
        } catch {
          errors.push("workout_sessions:network");
        }

        // Exercise history — paginated. Rows whose session is missing are rebuilt into
        // a session so progress and analytics keep working for legacy data.
        try {
          const { rows, error } = await fetchPages<ServerHistoryRow>(
            (offset) => `/api/exercise-history?limit=200&offset=${offset}`,
            "history",
          );
          if (error) {
            errors.push(`exercise_history:${error}`);
          } else {
            // Rebuild only for sessions that still have no sets stored (legacy rows).
            const existingIds = new Set(
              get()
                .workoutSessions.filter((session) => session.sets.length > 0)
                .map((session) => session.id),
            );
            const rebuilt = sessionsFromHistory(rows, existingIds, exerciseNameFor);
            if (rebuilt.length > 0) {
              set((s) => ({ workoutSessions: mergeSessions(s.workoutSessions, rebuilt, pending).items }));
            }
          }
        } catch {
          errors.push("exercise_history:network");
        }

        set((s) => ({
          sync: {
            ...s.sync,
            hydrating: false,
            hydratedFor: errors.length === 0 ? userId : s.sync.hydratedFor,
            lastSyncedAt: new Date().toISOString(),
            lastError: errors.length > 0 ? errors.join(", ") : null,
          },
        }));
        await get().refreshSync();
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
      resetAccount: () => {
        // An explicit account reset is the one place where the durable queue is wiped:
        // keeping it would re-upload data the user asked to remove.
        void clearQueue();
        set({ ...initialState(), levelUp: null });
      },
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

// Drain the offline queue on reconnect (client only). Draining is account-scoped, so
// operations from any other account stay parked.
if (typeof window !== "undefined") {
  let scheduled = false;
  const drain = () => {
    if (!navigator.onLine || scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      void useGymStore.getState().flushQueue();
    }, 0);
  };
  window.addEventListener("online", drain);
  window.addEventListener("focus", drain);
  // Attempt a drain on initial load and refresh the visible sync counters.
  setTimeout(() => {
    void useGymStore.getState().refreshSync().then(() => useGymStore.getState().flushQueue());
  }, 2000);
}

