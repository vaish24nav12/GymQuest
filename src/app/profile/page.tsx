"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, EmptyState, Modal, SectionTitle } from "@/components/ui";
import { Avatar, AchievementCard, ActivityCard, LevelBadge } from "@/components/game";
import { AvatarCustomizer } from "@/components/avatar-customizer";
import { useGymStore, useLevel, useStreak } from "@/lib/store";
import { DEMO_COSMETICS } from "@/lib/demo-data";
import { relativeTime } from "@/lib/utils";

export default function ProfilePage() {
  const user = useGymStore((s) => s.user);
  const updateProfile = useGymStore((s) => s.updateProfile);
  const sessions = useGymStore((s) => s.sessions);
  const userQuests = useGymStore((s) => s.userQuests);
  const quests = useGymStore((s) => s.quests);
  const achievements = useGymStore((s) => s.unlockedAchievements);
  const owned = useGymStore((s) => s.ownedCosmetics);
  const friends = useGymStore((s) => s.friends);
  const level = useLevel();
  const streak = useStreak();
  const [editing, setEditing] = useState(false);
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const subscription = useGymStore((s) => s.subscription);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio);

  const completed = userQuests.filter((q) => q.state === "completed");

  return (
    <div className="space-y-8">
      <Card className="photo-power frame relative overflow-hidden p-5 sm:p-7">
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar avatar={user.avatar} size={88} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="display text-3xl text-ink">{user.username}</h1>
              <Badge tone="signal" icon="Sparkles">{level.title}</Badge>
              {subscription.plan === "plus" && <Badge tone="amber" icon="Crown">Plus Founder</Badge>}
            </div>
            <p className="mt-1 text-sm text-muted">{user.bio}</p>
            <p className="mt-2 text-[11px] text-muted">Joined {new Date(user.joinedAt).toLocaleDateString()} · {user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <LevelBadge level={level.level} size="lg" />
            <div className="flex flex-col gap-2">
              <Button size="sm" icon="Share2" onClick={() => setShowcaseOpen(true)}>Show off</Button>
              <Button variant="ghost" size="sm" icon="Settings" onClick={() => setEditing((v) => !v)}>Edit</Button>
            </div>
          </div>
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-3 border-t border-line/25 pt-5 sm:grid-cols-4">
          {[
            { icon: "Sparkles", label: "Level", value: level.level },
            { icon: "Zap", label: "Total XP", value: level.currentXp },
            { icon: "Flame", label: "Streak", value: streak.current },
            { icon: "Award", label: "Achievements", value: achievements.length },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3 rounded-sm border border-line/25 bg-surface-2/60 p-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-signal-500/10 text-signal-200"><Icon name={s.icon} size={17} /></span>
              <div>
                <p className="display text-xl text-ink">{s.value}</p>
                <p className="text-[10px] text-muted">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {editing && (
        <Card className="p-5">
          <SectionTitle eyebrow="Edit" title="Profile details" />
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="mb-1.5 block text-xs text-muted">Username</span>
              <input className="input-field" value={username} maxLength={32} onChange={(e) => setUsername(e.target.value)} />
            </label>
            <label>
              <span className="mb-1.5 block text-xs text-muted">Short bio</span>
              <input className="input-field" value={bio} maxLength={140} onChange={(e) => setBio(e.target.value)} />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            <Button onClick={() => { updateProfile({ username, bio }); setEditing(false); }}>Save changes</Button>
          </div>
        </Card>
      )}

      <AvatarCustomizer />

      <div className="grid gap-6 xl:grid-cols-2">
        <section>
          <SectionTitle eyebrow="Collection" title="Achievements" action={<Link href="/achievements"><Button variant="subtle" size="sm">Full gallery</Button></Link>} />
          {achievements.length === 0 ? (
            <EmptyState icon="Trophy" title="No achievements yet" description="Log a workout to start earning optional badges." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {achievements.map((a) => <AchievementCard key={a.achievementId} id={a.achievementId} unlockedAt={a.unlockedAt} />)}
            </div>
          )}
        </section>

        <div className="space-y-6">
          <Card className="p-5">
            <SectionTitle eyebrow="Inventory" title="Cosmetics" subtitle={`${owned.length} of ${DEMO_COSMETICS.length} items`} />
            <div className="flex flex-wrap gap-2">
              {DEMO_COSMETICS.filter((c) => owned.includes(c.id)).map((c) => (
                <span key={c.id} className="flex items-center gap-2 rounded-sm border border-line/30 bg-surface-2 px-2.5 py-1.5 text-xs text-muted">
                  <span className="h-2 w-2 rounded-sm" style={{ background: c.color }} /> {c.name}
                </span>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle eyebrow="Connections" title="Friends" subtitle={`${friends.length} friends`} action={<Link href="/community"><Button variant="subtle" size="sm">Community</Button></Link>} />
            <div className="flex flex-wrap gap-2">
              {friends.map((f) => (
                <Badge key={f.id} tone="signal" icon="User">{f.username} · Lv {f.level}</Badge>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5">
          <SectionTitle eyebrow="History" title="Challenge history" />
          <div className="space-y-2">
            {completed.slice(0, 8).map((q) => {
              const quest = quests.find((x) => x.id === q.questId);
              return (
                <div key={q.questId} className="flex items-center gap-3 rounded-sm border border-line/25 bg-surface-2/60 p-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-signal-500/10 text-signal-200"><Icon name="Check" size={15} /></span>
                  <span className="flex-1 text-xs font-medium text-ink">{quest?.title ?? q.questId}</span>
                  <span className="text-[10px] text-muted">{q.completedAt ? relativeTime(q.completedAt) : ""}</span>
                </div>
              );
            })}
            {completed.length === 0 && <p className="py-6 text-center text-sm text-muted">No challenges completed yet.</p>}
          </div>
        </Card>
        <Card className="p-5">
          <SectionTitle eyebrow="History" title="Activity history" />
          <div className="space-y-2">
            {sessions.slice(0, 8).map((s) => <ActivityCard key={s.id} session={s} />)}
          </div>
        </Card>
      </div>

      <Modal open={showcaseOpen} onClose={() => setShowcaseOpen(false)} title="Your training card" size="sm">
        <div className="share-photo frame p-6 text-center">
          <div className="flex justify-center"><Avatar avatar={user.avatar} size={88} /></div>
          <p className="mono-label mt-4">GymQuest trainee</p>
          <p className="display text-3xl text-chalk">{user.username}</p>
          <p className="display mt-1 text-xl text-signal-300">Level {level.level} · {level.title}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Badge tone="amber" icon="Flame">{streak.current}-day streak</Badge>
            <Badge tone="mint" icon="Trophy">{achievements.length} badges</Badge>
          </div>
          {subscription.plan === "plus" && <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-amber">Plus Founder · cosmetic elite</p>}
          <p className="mt-5 text-xs text-muted">Real progress. No body metrics. No pressure.</p>
        </div>
        <div className="mt-4 flex gap-2">
          <Button
            full
            icon={copied ? "Check" : "Share2"}
            onClick={async () => {
              const text = `I'm a Level ${level.level} ${level.title} on GymQuest — ${streak.current}-day streak, ${achievements.length} badges. Training logged, no pressure.`;
              if (navigator.share) {
                await navigator.share({ title: "My GymQuest card", text }).catch(() => {});
              } else {
                await navigator.clipboard.writeText(text).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }
            }}
          >
            {copied ? "Copied" : "Share with friends"}
          </Button>
        </div>
        <p className="mt-3 text-center text-[11px] text-muted">Plus members unlock premium frames and cosmetics shown on this card.</p>
      </Modal>
    </div>
  );
}
