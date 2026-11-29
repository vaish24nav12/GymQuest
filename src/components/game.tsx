"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { Badge, Button, Card, Modal, ProgressBar } from "./ui";
import { cn, formatDuration, relativeTime } from "@/lib/utils";
import { useGymStore, useLevel, useStreak } from "@/lib/store";
import { DEMO_ACHIEVEMENTS, DEMO_COSMETICS } from "@/lib/demo-data";
import { computeReadiness } from "@/lib/game";
import { playChime } from "@/lib/sound";
import { useMotionEnabled } from "@/lib/hooks";
import type { ActivitySession, AvatarConfig, Challenge, Quest, UserQuest } from "@/lib/types";

const categoryTone: Record<string, "signal" | "steel" | "ember" | "mint" | "amber" | "neutral"> = {
  daily: "signal", weekly: "steel", learning: "ember", movement: "mint", wellness: "amber",
  exploration: "signal", community: "steel",
};

export function Avatar({ avatar, size = 44, className, label }: { avatar: AvatarConfig; size?: number; className?: string; label?: string }) {
  const get = (id?: string) => DEMO_COSMETICS.find((c) => c.id === id);
  const aura = get(avatar.aura);
  const accessory = get(avatar.accessory);
  const outfit = get(avatar.outfit);
  const expression = get(avatar.expression);
  const backdrop = get(avatar.backdrop);
  const motionEnabled = useMotionEnabled();
  const photo = avatar.style === "c-style-2" ? "/images/avatar-02.jpg" : "/images/avatar-01.jpg";
  const premium = avatar.style === "c-style-3";

  return (
    <div
      className={cn("relative shrink-0 overflow-hidden border border-line/40 bg-surface", premium && "border-signal-500/60", className)}
      style={{ width: size, height: size, backgroundColor: backdrop?.color ?? "var(--color-surface-2)" }}
      role="img"
      aria-label={label ?? "Your quest avatar"}
    >
      <Image src={photo} alt="" width={size} height={size} className="h-full w-full object-cover object-center" />
      <span className="pointer-events-none absolute inset-0 bg-black/10" />
      {outfit && <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3" style={{ backgroundColor: `${outfit.color}33` }} />}
      {expression && (
        <span className="pointer-events-none absolute left-0 top-0 flex h-1/3 w-1/3 items-center justify-center bg-surface-3/90" style={{ color: expression.color }}>
          <Icon name={expression.icon} size={Math.max(9, size / 4)} />
        </span>
      )}
      {aura && (
        <span
          className="pointer-events-none absolute inset-1 border"
          style={{ borderColor: aura.color, opacity: 0.55 }}
        />
      )}
      {premium && <span className="pointer-events-none absolute inset-0 border-2 border-signal/60" />}
      {accessory && (
        <span
          className="absolute bottom-0 right-0 flex h-1/3 w-1/3 items-center justify-center border-l border-t border-line bg-surface/90"
          style={{ color: accessory.color }}
        >
          <Icon name={accessory.icon} size={Math.max(9, size / 4)} />
        </span>
      )}
    </div>
  );
}

export function LevelBadge({ level, size = "md" }: { level: number; size?: "sm" | "md" | "lg" }) {
  const dims = { sm: "h-8 w-8 text-[10px]", md: "h-11 w-11 text-xs", lg: "h-14 w-14 text-sm" };
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center border border-signal-400/50 bg-surface font-mono font-semibold text-signal-300",
        dims[size],
      )}
      aria-label={`Level ${level}`}
    >
      <span>{level}</span>
    </div>
  );
}

export function ReadinessCard({ compact = false }: { compact?: boolean }) {
  const sessions = useGymStore((s) => s.sessions);
  const restDates = useGymStore((s) => s.restDates);
  const { activeToday } = useStreak();
  const readiness = computeReadiness(sessions, restDates, activeToday);

  return (
    <Card className={cn("frame p-4", compact && "p-4")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-code">Readiness</p>
          <p className="display mt-1 text-xl text-chalk">{readiness.label}</p>
        </div>
        <div className="text-right">
          <p className="display text-4xl leading-none text-signal-300">{readiness.score}</p>
          <p className="mono-label">/ 100</p>
        </div>
      </div>
      <ProgressBar value={readiness.score} tone={readiness.tone === "signal" ? "signal" : readiness.tone === "steel" ? "mint" : "amber"} className="mt-4" />
      <p className="mt-3 text-xs leading-relaxed text-muted">{readiness.guidance}</p>
      <p className="mt-2 text-[10px] text-dim">A gentle signal from participation and rest — not medical advice.</p>
      {!compact && (
        <Link href="/coach" className="mt-4 block">
          <Button variant="ghost" size="sm" full icon="Calendar">Plan a balanced week</Button>
        </Link>
      )}
    </Card>
  );
}

export function CountUp({ value, className }: { value: number; className?: string }) {
  const motionEnabled = useMotionEnabled();
  const [display, setDisplay] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    if (!motionEnabled) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const from = current.current;
    const diff = value - from;
    const start = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / 650);
      const next = Math.round(from + diff * progress);
      current.current = next;
      setDisplay(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, motionEnabled]);
  return <span className={className}>{display}</span>;
}

export function XPProgressBar({ compact = false }: { compact?: boolean }) {
  const level = useLevel();
  return (
    <div>
      {!compact && (
        <div className="mb-2 flex items-end justify-between gap-3">
          <div>
            <p className="mono-label">Experience</p>
            <p className="display text-xl text-ink">
              <CountUp value={level.xpIntoLevel} /> <span className="text-xs font-normal text-muted">/ {level.xpForNext} XP</span>
            </p>
          </div>
          <span className="text-xs font-medium text-signal-200">{level.progress}%</span>
        </div>
      )}
      <ProgressBar value={level.progress} />
      {!compact && <p className="mt-2 text-[11px] text-muted">{level.xpForNext - level.xpIntoLevel} XP until the next level</p>}
    </div>
  );
}

export function PlayerProfileCard() {
  const user = useGymStore((s) => s.user);
  const level = useLevel();
  const streak = useStreak();
  const achievements = useGymStore((s) => s.unlockedAchievements);
  return (
    <Card className="panel-raised relative overflow-hidden p-5">
      <div className="relative flex items-start gap-4">
        <Avatar avatar={user.avatar} size={64} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="display text-2xl tracking-tight text-ink">{user.username}</h2>
            <Badge tone="signal" icon="Sparkles">Lv {level.level}</Badge>
          </div>
          <p className="mt-0.5 text-sm text-signal-200/90">{level.title}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted">{user.bio}</p>
        </div>
        <LevelBadge level={level.level} />
      </div>
      <div className="relative mt-5">
        <XPProgressBar />
      </div>
      <div className="relative mt-5 grid grid-cols-3 gap-2 border-t border-line/25 pt-4 text-center">
        <div>
          <p className="display text-xl text-ink">{achievements.length}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted">Achievements</p>
        </div>
        <div>
          <p className="display text-xl text-ink">{streak.current}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted">Day streak</p>
        </div>
        <div>
          <p className="display text-xl text-ink"><CountUp value={level.currentXp} /></p>
          <p className="text-[10px] uppercase tracking-wider text-muted">Total XP</p>
        </div>
      </div>
    </Card>
  );
}

export function QuestCard({
  quest,
  entry,
  onOpen,
  compact = false,
}: {
  quest: Quest;
  entry?: UserQuest;
  onOpen: () => void;
  compact?: boolean;
}) {
  const completeQuest = useGymStore((s) => s.completeQuest);
  const startQuest = useGymStore((s) => s.startQuest);
  const savedQuestIds = useGymStore((s) => s.savedQuestIds);
  const toggleSavedQuest = useGymStore((s) => s.toggleSavedQuest);
  const motionEnabled = useMotionEnabled();
  const state = entry?.state ?? "available";
  const saved = savedQuestIds.includes(quest.id);

  return (
    <motion.div
      whileHover={motionEnabled ? { y: -3 } : undefined}
      whileTap={motionEnabled ? { scale: 0.99 } : undefined}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
    >
      <Card interactive className="flex h-full flex-col p-4">
        <div className="flex items-start gap-3">
          <div className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border",
            state === "completed" ? "border-signal-400/25 bg-signal-500/12 text-signal-200" : "border-signal-400/20 bg-signal-500/10 text-signal-200",
          )}>
            <Icon name={state === "completed" ? "CheckCircle2" : quest.icon} size={19} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mono-label text-[9px]">{quest.category}</span>
              <span className="text-[10px] text-muted">{quest.difficulty}</span>
            </div>
            <h3 className="mt-1.5 font-sans text-sm font-semibold leading-snug text-ink">{quest.title}</h3>
            {!compact && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{quest.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => toggleSavedQuest(quest.id)}
            aria-label={saved ? "Remove from saved" : "Save quest"}
            title={saved ? "Saved" : "Save quest"}
            className={cn("shrink-0 p-1 transition-colors", saved ? "text-signal-300" : "text-dim hover:text-chalk")}
          >
            <Icon name="Bookmark" size={16} />
          </button>
        </div>
        {!compact && (
          <div className="mt-3 flex items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><Icon name="Sparkles" size={13} />{quest.xpReward} XP</span>
            <span className="inline-flex items-center gap-1"><Icon name="Clock" size={13} />~{quest.durationMinutes} min</span>
            {entry?.completedAt && <span className="inline-flex items-center gap-1"><Icon name="Check" size={13} />{relativeTime(entry.completedAt)}</span>}
          </div>
        )}
        <div className="mt-auto flex items-center gap-2 pt-4">
          <Button variant="ghost" size="sm" onClick={onOpen} className="flex-1">
            {state === "completed" ? "Review" : "Details"}
          </Button>
          {state === "completed" ? (
            <span className="mono-label">Done</span>
          ) : (
            <Button
              size="sm"
              onClick={() => {
                if (state === "active") completeQuest(quest.id);
                else {
                  startQuest(quest.id);
                  completeQuest(quest.id);
                }
                playChime("quest", useGymStore.getState().preferences.soundEnabled);
              }}
            >
              {state === "active" ? "Complete" : "Start"}
            </Button>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

export function AchievementCard({ id, unlockedAt }: { id: string; unlockedAt?: string }) {
  const achievement = DEMO_ACHIEVEMENTS.find((a) => a.id === id);
  if (!achievement) return null;
  const unlocked = Boolean(unlockedAt);
  const rarityTone = { common: "neutral", uncommon: "steel", rare: "signal", legendary: "ember" } as const;
  return (
    <Card className={cn("p-4 text-center", !unlocked && "opacity-55")}>
      <div className={cn(
        "mx-auto flex h-12 w-12 items-center justify-center rounded-sm border",
        unlocked ? "border-signal-400/30 bg-signal-500/12 text-signal-200" : "border-line/30 bg-surface-2 text-muted",
      )}>
        <Icon name={unlocked ? achievement.icon : "Lock"} size={21} />
      </div>
      <p className="mt-3 font-sans text-sm font-semibold text-ink">{achievement.name}</p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted">{achievement.description}</p>
      <div className="mt-3 flex justify-center gap-1.5">
        <Badge tone={unlocked ? rarityTone[achievement.rarity] : "neutral"}>{achievement.rarity}</Badge>
        {unlockedAt && <span className="text-[10px] text-muted">{relativeTime(unlockedAt)}</span>}
      </div>
    </Card>
  );
}

export function ActivityCard({ session }: { session: ActivitySession }) {
  return (
    <div className="flex items-center gap-3 rounded-sm border border-line/25 bg-surface-2/60 p-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-sm bg-steel-500/10 text-steel-200">
        <Icon name={session.type === "walk" ? "Footprints" : session.type === "learning" ? "BookOpen" : "Activity"} size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">{session.title}</p>
        <p className="text-[11px] text-muted">{relativeTime(session.startedAt)} · {session.source === "timer" ? "timed" : "manual"}</p>
      </div>
      <span className="font-sans text-sm font-semibold text-signal-200">{formatDuration(session.durationSeconds)}</span>
    </div>
  );
}

export function ChallengeCard({ challenge }: { challenge: Challenge }) {
  const join = useGymStore((s) => s.joinChallenge);
  const advance = useGymStore((s) => s.advanceChallenge);
  const pct = Math.round((challenge.progress / challenge.goal) * 100);
  return (
    <Card className="flex h-full flex-col p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-sm bg-ember-500/10 text-ember-200">
          <Icon name={challenge.icon} size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-sm font-semibold text-ink">{challenge.title}</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">{challenge.description}</p>
        </div>
      </div>
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-[11px] text-muted">
          <span>{challenge.progress} / {challenge.goal} steps</span>
          <span>{pct}%</span>
        </div>
        <ProgressBar value={pct} tone="ember" />
      </div>
      <div className="mt-auto pt-4">
        {challenge.joined ? (
          <Button variant="ghost" size="sm" full icon="Check" onClick={() => advance(challenge.id)}>
            Log a step
          </Button>
        ) : (
          <Button size="sm" full icon="Plus" onClick={() => join(challenge.id)}>Join challenge</Button>
        )}
      </div>
    </Card>
  );
}

export function NotificationPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const notifications = useGymStore((s) => s.notifications);
  const markRead = useGymStore((s) => s.markNotificationRead);
  const markAll = useGymStore((s) => s.markAllNotificationsRead);
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <Modal open={open} onClose={onClose} title="Notifications">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs text-muted">{unread} unread</p>
        <Button variant="subtle" size="sm" onClick={markAll}>Mark all read</Button>
      </div>
      <div className="scroll-thin max-h-[55vh] space-y-2 overflow-y-auto pr-1">
        {notifications.length === 0 && <p className="py-8 text-center text-sm text-muted">No notifications yet.</p>}
        {notifications.map((n) => (
          <button
            key={n.id}
            onClick={() => markRead(n.id)}
            className={cn(
              "w-full rounded-sm border p-3 text-left transition-colors",
              n.read ? "border-line/25 bg-surface-2/60" : "border-signal-400/20 bg-signal-500/8",
            )}
          >
            <div className="flex items-center gap-2">
              <Icon name={n.type === "achievement" ? "Award" : n.type === "level" ? "Trophy" : n.type === "quest" ? "ListTodo" : "Bell"} size={15} className="text-signal-200" />
              <span className="flex-1 text-sm font-medium text-ink">{n.title}</span>
              <span className="text-[10px] text-muted">{relativeTime(n.createdAt)}</span>
            </div>
            <p className="mt-1 pl-6 text-xs leading-relaxed text-muted">{n.body}</p>
          </button>
        ))}
      </div>
    </Modal>
  );
}

export function PremiumUpgradeCard({ onUpgrade }: { onUpgrade?: () => void }) {
  return (
    <Card className="panel-raised relative overflow-hidden border-signal-400/20 p-5">
      <div className="relative">
        <Badge tone="signal" icon="Crown">GymQuest Plus</Badge>
        <h3 className="mt-3 display text-2xl text-ink">More ways to personalise your training</h3>
        <p className="mt-2 max-w-md text-xs leading-relaxed text-muted">
          Expanded cosmetics, premium themes, advanced progress views and custom quest collections.
          <strong className="text-ink"> No XP boosts, no advantages, no loot boxes.</strong>
        </p>
        <ul className="mt-4 grid gap-2 text-xs text-muted sm:grid-cols-2">
          {["Premium cosmetic collections", "Advanced progress views", "Custom quest collections", "Additional themes"].map((item) => (
            <li key={item} className="flex items-center gap-2"><Icon name="Check" size={14} className="text-mint" />{item}</li>
          ))}
        </ul>
        {onUpgrade && <Button className="mt-5" icon="Sparkles" onClick={onUpgrade}>Explore Plus</Button>}
      </div>
    </Card>
  );
}

export function LevelUpOverlay() {
  const levelUp = useGymStore((s) => s.levelUp);
  const dismiss = useGymStore((s) => s.dismissLevelUp);
  const soundEnabled = useGymStore((s) => s.preferences.soundEnabled);
  const totalXp = useGymStore((s) => s.user.totalXp);
  const motionEnabled = useMotionEnabled();
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    if (levelUp && !played) {
      playChime("level", soundEnabled);
      setPlayed(true);
    }
    if (!levelUp) setPlayed(false);
  }, [levelUp, played, soundEnabled]);

  const milestone = [5, 10, 20, 30, 50].includes(levelUp?.level ?? 0);

  return (
    <Modal open={Boolean(levelUp)} onClose={dismiss} title="Level up" size="sm">
      {levelUp && (
        <div className="relative overflow-hidden">
          <div className="border-l-2 border-signal bg-surface-2/85 p-4">
            <p className="section-code">{milestone ? "Milestone reached" : "Progression update"}</p>
            <div className="mt-2 flex items-end gap-4">
              <motion.div
                initial={motionEnabled ? { scale: 0.8, opacity: 0 } : false}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <LevelBadge level={levelUp.level} size="lg" />
              </motion.div>
              <div>
                <p className="display text-5xl leading-none text-chalk">Level up</p>
                <p className="mono-label mt-1">{totalXp} total XP</p>
              </div>
            </div>
            <p className="display mt-5 text-3xl text-signal-300">{levelUp.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              You earned this through consistency, learning and recovery. Rest was part of the work.
            </p>
          </div>

          <div className="mt-4 border border-line bg-surface p-4">
            <p className="mono-label mb-3">Unlocked rewards</p>
            {levelUp.unlockedCosmetics.length === 0 ? (
              <p className="text-xs text-muted">No new cosmetics at this level. The Quest Map holds more.</p>
            ) : (
              <div className="space-y-2">
                {levelUp.unlockedCosmetics.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 text-xs text-chalk">
                    <span className="flex h-8 w-8 items-center justify-center border" style={{ borderColor: c.color, color: c.color }}>
                      <Icon name={c.icon} size={15} />
                    </span>
                    {c.name} <span className="mono-label">cosmetic</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <Button full className="mt-5" onClick={dismiss}>Continue</Button>
        </div>
      )}
    </Modal>
  );
}

/** Small, non-blocking +XP toast shown when a reward lands. */
export function XpGainToast() {
  const gain = useGymStore((s) => s.xpGain);
  const clear = useGymStore((s) => s.clearXpGain);
  const motionEnabled = useMotionEnabled();

  useEffect(() => {
    if (!gain) return;
    const id = setTimeout(clear, 3200);
    return () => clearTimeout(id);
  }, [gain, clear]);

  return (
    <AnimatePresence>
      {gain && (
        <motion.div
          role="status"
          className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 lg:bottom-6"
          initial={motionEnabled ? { opacity: 0, y: 16, scale: 0.96 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={motionEnabled ? { opacity: 0, y: -8, transition: { duration: 0.12, ease: [0.7, 0, 0.84, 0] } } : undefined}
          transition={{ duration: motionEnabled ? 0.24 : 0, ease: [0.16, 1, 0.3, 1] }}
        >
          <button
            onClick={clear}
            className="flex items-center gap-2 border border-signal-400/40 bg-surface px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-signal-300"
          >
            <Icon name="Zap" size={14} /> +{gain.amount} XP · {gain.reason.slice(0, 30)}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
