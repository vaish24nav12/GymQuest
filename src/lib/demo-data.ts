import type {
  Achievement,
  ActivitySession,
  Challenge,
  CommunityPost,
  Cosmetic,
  Friend,
  Quest,
  XPTransaction,
} from "./types";
import { dateKey } from "./game";

const daysAgo = (days: number, hour = 9) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const DEMO_QUESTS: Quest[] = [
  {
    id: "q-walk",
    title: "Neighbourhood Explorer",
    description: "Take a gentle walk and notice three things around you.",
    category: "movement",
    difficulty: "gentle",
    xpReward: 20,
    durationMinutes: 10,
    icon: "Footprints",
    instructions: ["Put on comfortable shoes", "Walk at a conversational pace", "Notice three details nearby"],
    safetyNote: "Stop if you feel unwell. A shorter walk still counts.",
    schedule: "daily",
    tags: ["low-mobility"],
  },
  {
    id: "q-learn",
    title: "Learn a Movement",
    description: "Read about one exercise and how to modify it safely.",
    category: "learning",
    difficulty: "gentle",
    xpReward: 18,
    durationMinutes: 8,
    icon: "BookOpen",
    instructions: ["Open the exercise library", "Choose one beginner exercise", "Read the modifications and safety notes"],
    schedule: "daily",
    tags: ["seated"],
  },
  {
    id: "q-mobility",
    title: "Morning Mobility",
    description: "A short, gentle mobility learning session.",
    category: "movement",
    difficulty: "light",
    xpReward: 22,
    durationMinutes: 8,
    icon: "Waves",
    instructions: ["Start slowly", "Move through a comfortable range", "Breathe steadily"],
    safetyNote: "Never move into pain. Modify or skip any movement.",
    schedule: "daily",
    tags: ["low-mobility"],
  },
  {
    id: "q-recovery",
    title: "Recovery Ritual",
    description: "Take a deliberate rest break and hydrate.",
    category: "wellness",
    difficulty: "gentle",
    xpReward: 15,
    durationMinutes: 5,
    icon: "Moon",
    instructions: ["Step away from screens", "Stretch lightly if comfortable", "Have a glass of water"],
    schedule: "daily",
    tags: ["seated"],
  },
  {
    id: "q-explore",
    title: "Activity Explorer",
    description: "Explore an activity category you haven't tried yet.",
    category: "exploration",
    difficulty: "gentle",
    xpReward: 20,
    durationMinutes: 10,
    icon: "Compass",
    instructions: ["Open the exercise library", "Pick an unfamiliar category", "Save one exercise for later"],
    schedule: "weekly",
    tags: [],
  },
  {
    id: "q-balance",
    title: "Balance Basics",
    description: "Learn one balance exercise with a support nearby.",
    category: "movement",
    difficulty: "light",
    xpReward: 24,
    durationMinutes: 8,
    icon: "Leaf",
    instructions: ["Stand near a wall or chair", "Try the exercise for a few breaths", "Switch sides if relevant"],
    safetyNote: "Use support. Skip if you feel unsteady.",
    schedule: "weekly",
    tags: ["seated"],
  },
  {
    id: "q-routine",
    title: "Balanced Routine",
    description: "Plan a week with movement, learning and rest.",
    category: "wellness",
    difficulty: "light",
    xpReward: 25,
    durationMinutes: 6,
    icon: "Target",
    instructions: ["Choose two movement days", "Choose one learning moment", "Mark at least one rest day"],
    schedule: "weekly",
    tags: ["seated"],
  },
  {
    id: "q-community",
    title: "Share a Win",
    description: "Share a learning moment or achievement with the community.",
    category: "community",
    difficulty: "gentle",
    xpReward: 18,
    durationMinutes: 4,
    icon: "Users",
    instructions: ["Choose a non-sensitive achievement", "Write a short encouraging note", "Post to the community feed"],
    schedule: "weekly",
    tags: [],
  },
  {
    id: "q-strength",
    title: "Strength Fundamentals",
    description: "Learn the basics of one bodyweight movement.",
    category: "learning",
    difficulty: "light",
    xpReward: 22,
    durationMinutes: 12,
    icon: "Dumbbell",
    instructions: ["Read the exercise guide", "Note the easiest modification", "Practice only if comfortable"],
    safetyNote: "Learning counts even without performing the movement.",
    schedule: "weekly",
    tags: ["seated"],
  },
  {
    id: "q-stretch",
    title: "Flexibility Notes",
    description: "Explore one flexibility exercise and its modifications.",
    category: "learning",
    difficulty: "gentle",
    xpReward: 18,
    durationMinutes: 7,
    icon: "Sparkles",
    instructions: ["Pick a flexibility entry", "Read safety considerations", "Try a comfortable version"],
    schedule: "once",
    tags: ["low-mobility"],
  },
  {
    id: "q-breath",
    title: "Calm Breathing",
    description: "A short wellness break focused on breathing.",
    category: "wellness",
    difficulty: "gentle",
    xpReward: 12,
    durationMinutes: 3,
    icon: "Heart",
    instructions: ["Sit comfortably", "Breathe slowly for a few minutes", "Notice how you feel"],
    schedule: "daily",
    tags: ["seated"],
  },
  {
    id: "q-educational",
    title: "Wellness Reading",
    description: "Read a short, credible article about healthy habits.",
    category: "learning",
    difficulty: "gentle",
    xpReward: 16,
    durationMinutes: 8,
    icon: "Brain",
    instructions: ["Choose an educational topic", "Read for a few minutes", "Note one takeaway"],
    schedule: "weekly",
    tags: ["seated"],
  },
];

export interface Exercise {
  id: string;
  name: string;
  category: string;
  description: string;
  instructions: string[];
  equipment: string;
  modifications: string;
  safety: string;
  tip: string;
  difficulty: string;
}

export const DEMO_EXERCISES: Exercise[] = [
  {
    id: "e-1",
    name: "Easy Walk",
    category: "Walking",
    description: "A low-pressure walk at a pace where talking is comfortable.",
    instructions: ["Start with a few slow steps", "Keep shoulders relaxed", "Walk for as long as feels good"],
    equipment: "Comfortable shoes",
    modifications: "Walk indoors, take shorter intervals, or use a support.",
    safety: "Stop if you feel pain, dizziness or discomfort.",
    tip: "Consistency beats intensity. Ten minutes counts.",
    difficulty: "Beginner",
  },
  {
    id: "e-2",
    name: "Seated Mobility Flow",
    category: "Mobility",
    description: "Gentle joint movements that can be done seated.",
    instructions: ["Sit tall", "Roll shoulders gently", "Move ankles and wrists slowly"],
    equipment: "Chair",
    modifications: "Move only through a comfortable range.",
    safety: "Avoid sharp pain; breathe naturally.",
    tip: "Great on rest days.",
    difficulty: "Beginner",
  },
  {
    id: "e-3",
    name: "Wall Support Balance",
    category: "Balance",
    description: "Learn balance with a wall or sturdy chair nearby.",
    instructions: ["Stand near support", "Shift weight gently", "Hold briefly, then switch"],
    equipment: "Wall or chair",
    modifications: "Stay seated and practise weight shifts.",
    safety: "Keep support within reach; skip if unsteady.",
    tip: "Balance training is a skill, not a test.",
    difficulty: "Beginner",
  },
  {
    id: "e-4",
    name: "Sit-to-Stand Practice",
    category: "Strength learning",
    description: "Learn the pattern of standing up with control.",
    instructions: ["Sit toward the front of the chair", "Lean slightly forward", "Stand if comfortable, then sit slowly"],
    equipment: "Chair",
    modifications: "Use arm support or practise partial movements.",
    safety: "Do not lock knees; stop if uncomfortable.",
    tip: "Learning the pattern is progress.",
    difficulty: "Beginner",
  },
  {
    id: "e-5",
    name: "Gentle Stretch",
    category: "Flexibility",
    description: "Easy stretches held without forcing a range.",
    instructions: ["Warm up lightly", "Move into a comfortable stretch", "Hold and breathe"],
    equipment: "None",
    modifications: "Use a chair or wall for support.",
    safety: "Never bounce or push into pain.",
    tip: "Flexibility improves slowly; be patient.",
    difficulty: "Beginner",
  },
  {
    id: "e-6",
    name: "Recovery Breathing",
    category: "Recovery",
    description: "A calm breathing practice for rest days.",
    instructions: ["Sit or lie comfortably", "Breathe in slowly", "Exhale longer than you inhale"],
    equipment: "None",
    modifications: "Practise seated or standing.",
    safety: "If breathing feels strained, stop and rest.",
    tip: "Rest is part of a balanced routine.",
    difficulty: "Beginner",
  },
  {
    id: "e-7",
    name: "Step Rhythm",
    category: "Cardio learning",
    description: "Explore a comfortable stepping rhythm.",
    instructions: ["March in place gently", "Keep a steady, easy pace", "Pause whenever needed"],
    equipment: "None",
    modifications: "Seated marching works too.",
    safety: "Keep it conversational, not exhausting.",
    tip: "There is no target speed.",
    difficulty: "Beginner",
  },
  {
    id: "e-8",
    name: "Desk Reset",
    category: "Mobility",
    description: "A short break from long periods of sitting.",
    instructions: ["Stand if comfortable", "Roll shoulders", "Look away from the screen"],
    equipment: "None",
    modifications: "All movements can be done seated.",
    safety: "Move gently; no abrupt motions.",
    tip: "A two-minute reset is a meaningful break.",
    difficulty: "Beginner",
  },
];

export const DEMO_ACHIEVEMENTS: Achievement[] = [
  { id: "a-first", name: "First Quest", description: "Complete your first quest.", icon: "Sparkles", rarity: "common", rewardXp: 10, criteria: { metric: "questsCompleted", target: 1 } },
  { id: "a-curious", name: "Curious Explorer", description: "Try three activity categories.", icon: "Compass", rarity: "uncommon", rewardXp: 20, criteria: { metric: "categoriesExplored", target: 3 } },
  { id: "a-learner", name: "Learning Champion", description: "Complete five learning quests.", icon: "BookOpen", rarity: "uncommon", rewardXp: 25, criteria: { metric: "learningSessions", target: 5 } },
  { id: "a-consistency", name: "Consistency Milestone", description: "Complete ten quests.", icon: "Target", rarity: "rare", rewardXp: 40, criteria: { metric: "questsCompleted", target: 10 } },
  { id: "a-community", name: "Community Contributor", description: "Contribute to the community three times.", icon: "Users", rarity: "uncommon", rewardXp: 20, criteria: { metric: "communityContributions", target: 3 } },
  { id: "a-explorer", name: "Activity Explorer", description: "Record five activity sessions.", icon: "Map", rarity: "common", rewardXp: 15, criteria: { metric: "sessionsRecorded", target: 5 } },
  { id: "a-rest", name: "Rest & Recovery Advocate", description: "Declare two rest days.", icon: "Moon", rarity: "rare", rewardXp: 30, criteria: { metric: "restDays", target: 2 } },
  { id: "a-collector", name: "Quest Collector", description: "Complete twenty quests.", icon: "Trophy", rarity: "legendary", rewardXp: 50, criteria: { metric: "questsCompleted", target: 20 } },
  { id: "a-challenge", name: "Team Player", description: "Join a community challenge.", icon: "Shield", rarity: "common", rewardXp: 10, criteria: { metric: "challengesJoined", target: 1 } },
  { id: "a-level10", name: "Quest Seeker", description: "Reach level 10.", icon: "Star", rarity: "rare", rewardXp: 40, criteria: { metric: "level", target: 10 } },
];

export const DEMO_COSMETICS: Cosmetic[] = [
  { id: "c-style-1", name: "Explorer", kind: "avatarStyle", color: "#0E5C4B", icon: "Sparkles", unlock: { type: "free" }, premium: false },
  { id: "c-style-2", name: "Wayfinder", kind: "avatarStyle", color: "#8E887C", icon: "Compass", unlock: { type: "level", value: 5 }, premium: false },
  { id: "c-outfit-1", name: "Night Runner", kind: "outfit", color: "#5F6462", icon: "Zap", unlock: { type: "free" }, premium: false },
  { id: "c-outfit-2", name: "Aurora Cloak", kind: "outfit", color: "#8E887C", icon: "Gem", unlock: { type: "achievement", value: "a-curious" }, premium: false },
  { id: "c-outfit-3", name: "Champion Armour", kind: "outfit", color: "#CFC9BD", icon: "Crown", unlock: { type: "level", value: 10 }, premium: false },
  { id: "c-acc-1", name: "Focus Band", kind: "accessory", color: "#0A6B55", icon: "Star", unlock: { type: "free" }, premium: false },
  { id: "c-acc-2", name: "Rest Halo", kind: "accessory", color: "#15181A", icon: "Moon", unlock: { type: "achievement", value: "a-rest" }, premium: false },
  { id: "c-aura-1", name: "Soft Glow", kind: "aura", color: "#5F6462", icon: "Sparkles", unlock: { type: "free" }, premium: false },
  { id: "c-aura-2", name: "Nebula", kind: "aura", color: "#0A6B55", icon: "Gem", unlock: { type: "plus" }, premium: true },
  { id: "c-theme-2", name: "Night Floor", kind: "theme", color: "#101211", icon: "Moon", unlock: { type: "plus" }, premium: true },
  // Expressions — personality, never appearance judgement
  { id: "e-calm", name: "Calm", kind: "expression", color: "#8E887C", icon: "Moon", unlock: { type: "free" }, premium: false },
  { id: "e-cheer", name: "Cheerful", kind: "expression", color: "#CFC9BD", icon: "Sparkles", unlock: { type: "free" }, premium: false },
  { id: "e-focus", name: "Focused", kind: "expression", color: "#8E887C", icon: "Target", unlock: { type: "level", value: 5 }, premium: false },
  { id: "e-dream", name: "Dreamy", kind: "expression", color: "#0E5C4B", icon: "Star", unlock: { type: "achievement", value: "a-rest" }, premium: false },
  // Backdrops — scene cards for the avatar, unlocked through play
  { id: "b-dusk", name: "Dusk Ridge", kind: "backdrop", color: "#5F6462", icon: "Waves", unlock: { type: "free" }, premium: false },
  { id: "b-forest", name: "Quiet Forest", kind: "backdrop", color: "#8E887C", icon: "Leaf", unlock: { type: "achievement", value: "a-curious" }, premium: false },
  { id: "b-arcade", name: "Neon Arcade", kind: "backdrop", color: "#15181A", icon: "Zap", unlock: { type: "level", value: 10 }, premium: false },
  { id: "b-galaxy", name: "Galaxy", kind: "backdrop", color: "#0A6B55", icon: "Gem", unlock: { type: "plus" }, premium: true },
  // Additional style pieces
  { id: "c-style-3", name: "Trailblazer", kind: "avatarStyle", color: "#5F6462", icon: "Leaf", unlock: { type: "level", value: 10 }, premium: false },
  { id: "c-acc-3", name: "Compass Pin", kind: "accessory", color: "#CFC9BD", icon: "Compass", unlock: { type: "achievement", value: "a-explorer" }, premium: false },
  { id: "c-outfit-4", name: "Starlight", kind: "outfit", color: "#0A6B55", icon: "Star", unlock: { type: "plus" }, premium: true },
];

export const DEMO_FRIENDS: Friend[] = [
  { id: "f-1", username: "Mira", level: 12, avatar: { style: "c-style-1", outfit: "c-outfit-2", accessory: "c-acc-1", aura: "c-aura-1", expression: "e-calm", backdrop: "b-dusk", theme: "midnight" }, status: "online" },
  { id: "f-2", username: "Jun", level: 8, avatar: { style: "c-style-2", outfit: "c-outfit-1", accessory: "c-acc-1", aura: "c-aura-1", expression: "e-cheer", backdrop: "b-dusk", theme: "midnight" }, status: "resting" },
  { id: "f-3", username: "Ash", level: 21, avatar: { style: "c-style-1", outfit: "c-outfit-3", accessory: "c-acc-2", aura: "c-aura-2", expression: "e-focus", backdrop: "b-arcade", theme: "aurora" }, status: "offline" },
];

export const DEMO_CHALLENGES: Challenge[] = [
  { id: "ch-1", title: "Learn Five Movements", description: "Explore five beginner exercises this week. Learning counts.", category: "learning", goal: 5, progress: 3, endsAt: daysAgo(-4), joined: true, icon: "BookOpen" },
  { id: "ch-2", title: "Walking Together", description: "Share gentle walks with your team. No distance targets.", category: "movement", goal: 4, progress: 2, endsAt: daysAgo(-5), joined: true, icon: "Footprints" },
  { id: "ch-3", title: "Three Activity Categories", description: "Try three different activity categories this week.", category: "exploration", goal: 3, progress: 1, endsAt: daysAgo(-3), joined: false, icon: "Compass" },
  { id: "ch-4", title: "Rest Week", description: "Include at least two deliberate rest days this week.", category: "wellness", goal: 2, progress: 1, endsAt: daysAgo(-6), joined: false, icon: "Moon" },
];

export const DEMO_POSTS: CommunityPost[] = [
  {
    id: "p-1",
    authorId: "f-1",
    authorName: "Mira",
    authorLevel: 12,
    kind: "achievement",
    body: "Unlocked Curious Explorer today. I had no idea seated mobility had so many variations!",
    createdAt: daysAgo(0, 10),
    reactions: { "✨": ["f-2", "f-3"], "💜": ["f-3"] },
    comments: [{ id: "cm-1", authorName: "Jun", body: "Congrats! Saving that for my rest day.", createdAt: daysAgo(0, 11) }],
  },
  {
    id: "p-2",
    authorId: "f-2",
    authorName: "Jun",
    authorLevel: 8,
    kind: "learning",
    body: "Today's learning quest taught me that modifying an exercise is a skill, not a shortcut.",
    createdAt: daysAgo(1, 16),
    reactions: { "💜": ["f-1"] },
    comments: [],
  },
  {
    id: "p-3",
    authorId: "f-3",
    authorName: "Ash",
    authorLevel: 21,
    kind: "quest",
    body: "Joined the Rest Week challenge. Recovery is part of the plan, not a break from it.",
    createdAt: daysAgo(2, 9),
    reactions: { "✨": ["f-1", "f-2"] },
    comments: [],
  },
];

/** Seed history is clearly labelled demo data, never presented as real user data. */
export function demoHistory() {
  const sessions: ActivitySession[] = [];
  const transactions: XPTransaction[] = [];
  const pattern = [
    { day: 13, type: "walk" as const, title: "Easy Walk", minutes: 12 },
    { day: 12, type: "mobility" as const, title: "Morning Mobility", minutes: 8 },
    { day: 10, type: "learning" as const, title: "Exercise Library Reading", minutes: 10 },
    { day: 9, type: "walk" as const, title: "Neighbourhood Walk", minutes: 15 },
    { day: 7, type: "recovery" as const, title: "Recovery Breathing", minutes: 5 },
    { day: 6, type: "balance" as const, title: "Wall Support Balance", minutes: 8 },
    { day: 4, type: "mobility" as const, title: "Desk Reset", minutes: 6 },
    { day: 3, type: "wellness" as const, title: "Calm Breathing", minutes: 4 },
    { day: 1, type: "walk" as const, title: "Easy Walk", minutes: 11 },
    { day: 0, type: "learning" as const, title: "Strength Fundamentals", minutes: 9 },
  ];

  pattern.forEach((p, i) => {
    const started = daysAgo(p.day, 9 + (i % 4));
    sessions.push({
      id: `seed-session-${i}`,
      type: p.type,
      title: p.title,
      durationSeconds: p.minutes * 60,
      startedAt: started,
      endedAt: new Date(new Date(started).getTime() + p.minutes * 60_000).toISOString(),
      source: "manual",
    });
    const xp = 18;
    transactions.push({
      id: `seed-xp-${i}`,
      amount: xp,
      reason: `Demo: ${p.title}`,
      createdAt: started,
      dateKey: dateKey(started),
    });
  });

  return { sessions, transactions };
}
