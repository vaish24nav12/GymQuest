"use client";

import { Badge, Card, SectionTitle } from "@/components/ui";
import { AchievementCard } from "@/components/game";
import { useGymStore, useLevel } from "@/lib/store";
import { DEMO_ACHIEVEMENTS } from "@/lib/demo-data";
import { statsFrom } from "@/lib/game";

export default function AchievementsPage() {
  const unlocked = useGymStore((s) => s.unlockedAchievements);
  const sessions = useGymStore((s) => s.sessions);
  const userQuests = useGymStore((s) => s.userQuests);
  const quests = useGymStore((s) => s.quests);
  const transactions = useGymStore((s) => s.transactions);
  const community = useGymStore((s) => s.communityContributions);
  const challenges = useGymStore((s) => s.challenges);
  const restDays = useGymStore((s) => s.restDates);
  const level = useLevel();
  const stats = statsFrom(userQuests, sessions, transactions, community, challenges.filter((c) => c.joined).length, restDays.length, quests);

  const values: Record<string, number> = {
    questsCompleted: stats.questsCompleted,
    learningSessions: stats.learningSessions,
    categoriesExplored: stats.categoriesExplored.length,
    communityContributions: stats.communityContributions,
    restDays: stats.restDays,
    sessionsRecorded: stats.sessionsRecorded,
    level: level.level,
    challengesJoined: stats.challengesJoined,
  };

  const groups = [
    { title: "Getting started", ids: ["a-first", "a-explorer", "a-challenge"] },
    { title: "Curiosity & learning", ids: ["a-curious", "a-learner"] },
    { title: "Consistency & balance", ids: ["a-consistency", "a-rest", "a-collector", "a-level10"] },
    { title: "Community", ids: ["a-community"] },
  ];

  return (
    <div className="space-y-8">
      <div className="photo-classic frame reveal p-5 sm:p-7">
        <p className="section-code">Optional milestones</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">Achievements</h1>
        <p className="mt-3 max-w-lg text-sm text-muted">
          {unlocked.length} of {DEMO_ACHIEVEMENTS.length} unlocked. Every badge celebrates logged work, learning, consistency or rest — never intensity.
        </p>
      </div>

      <Card className="p-5">
        <SectionTitle eyebrow="Overview" title="Your collection" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(["common", "uncommon", "rare", "legendary"] as const).map((rarity) => {
            const items = DEMO_ACHIEVEMENTS.filter((a) => a.rarity === rarity);
            const done = items.filter((a) => unlocked.some((u) => u.achievementId === a.id)).length;
            return (
              <div key={rarity} className="rounded-sm border border-line/30 bg-surface-2/60 p-4">
                <Badge tone={rarity === "legendary" ? "amber" : rarity === "rare" ? "signal" : rarity === "uncommon" ? "steel" : "neutral"}>{rarity}</Badge>
                <p className="mt-3 display text-3xl text-ink">{done}<span className="text-sm text-muted">/{items.length}</span></p>
              </div>
            );
          })}
        </div>
      </Card>

      {groups.map((group) => (
        <section key={group.title}>
          <SectionTitle eyebrow="Gallery" title={group.title} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {group.ids.map((id) => {
              const achievement = DEMO_ACHIEVEMENTS.find((a) => a.id === id);
              const entry = unlocked.find((u) => u.achievementId === id);
              const current = achievement ? (values[achievement.criteria.metric] ?? 0) : 0;
              return (
                <div key={id}>
                  <AchievementCard id={id} unlockedAt={entry?.unlockedAt} />
                  {achievement && !entry && (
                    <p className="mt-1.5 text-center text-[10px] text-muted">
                      Progress: {Math.min(current, achievement.criteria.target)}/{achievement.criteria.target}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
