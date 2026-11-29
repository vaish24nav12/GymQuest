"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Button, Card, EmptyState, ProgressBar } from "@/components/ui";
import { Avatar, LevelBadge, QuestCard, ChallengeCard, XPProgressBar, ReadinessCard } from "@/components/game";
import { QuestDetailModal } from "@/components/quest-detail";
import { useGymStore, useLevel, useStreak } from "@/lib/store";
import { EXERCISE_GUIDES, personalRecords } from "@/lib/workouts";
import { FOLLOW_SESSIONS } from "@/lib/sessions";
import { WeeklyGoal } from "@/components/WeeklyGoal";
import { ChallengeCarousel } from "@/components/ChallengeCarousel";
import { ReferenceBodyFocus } from "@/components/ReferenceBodyFocus";
import { useSmartRecommendations } from "@/lib/hooks";
import { greeting } from "@/lib/utils";
import type { Quest } from "@/lib/types";

const DAY_MS = 86_400_000;

function useHomeData() {
  const user = useGymStore((s) => s.user);
  const quests = useGymStore((s) => s.quests);
  const userQuests = useGymStore((s) => s.userQuests);
  const sessions = useGymStore((s) => s.sessions);
  const challenges = useGymStore((s) => s.challenges);
  const achievementCount = useGymStore((s) => s.unlockedAchievements.length);
  const onboardingDone = useGymStore((s) => s.onboardingDone);
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const activePlanId = useGymStore((s) => s.activePlanId);
  const plans = useGymStore((s) => s.workoutPlans);
  const level = useLevel();
  const streak = useStreak();

  const daily = quests.filter((q) => q.schedule === "daily").slice(0, 4);
  const smart = useSmartRecommendations(3);
  const todayKey = new Date().toDateString();
  const completedToday = userQuests.filter(
    (q) => q.state === "completed" && q.completedAt && new Date(q.completedAt).toDateString() === todayKey,
  ).length;
  const todayMinutes = sessions
    .filter((s) => new Date(s.startedAt).toDateString() === todayKey)
    .reduce((sum, s) => sum + s.durationSeconds, 0) / 60;
  const activeEntry = userQuests.find((q) => q.state === "active");
  const activeQuest = quests.find((q) => q.id === activeEntry?.questId) ?? null;
  const dailyDone = daily.filter((q) => userQuests.find((u) => u.questId === q.id && u.state === "completed")).length;
  const recentSets = workoutSessions.flatMap((s) => s.sets).slice(-8).reverse();
  const setsThisWeek = workoutSessions
    .flatMap((s) => s.sets)
    .filter((set) => Date.now() - new Date(set.completedAt).getTime() < 7 * DAY_MS).length;
  const activePlan = plans.find((p) => p.id === activePlanId) ?? null;

  return {
    user, quests, userQuests, sessions, challenges, achievementCount, onboardingDone,
    workoutSessions, recentSets, setsThisWeek, activePlan, level, streak, daily,
    recommended: smart.quests, recLabel: smart.label, completedToday, todayMinutes,
    activeQuest, dailyDone,
  };
}

type HomeData = ReturnType<typeof useHomeData>;

/** One consistent editorial header: mono eyebrow, serif title, quiet action. */
function SectionHeader({ code, title, action, subtitle }: {
  code: string;
  title: string;
  action?: ReactNode;
  subtitle?: string;
}) {
  return (
    <div className="section-head">
      <div className="min-w-0">
        <p className="section-code">{code}</p>
        <h2 className="display mt-1 text-[26px] leading-tight text-chalk sm:text-[30px]">{title}</h2>
        {subtitle && <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-[11px] font-medium text-signal-300 hover:underline">
      {children} <Icon name="ChevronRight" size={12} />
    </Link>
  );
}

function Masthead({ data }: { data: HomeData }) {
  return (
    <section className="panel-raised hero-photo frame relative overflow-hidden border border-line p-5 sm:p-7">
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar avatar={data.user.avatar} size={56} />
          <div className="min-w-0">
            <p className="mono-label">{greeting()}, {data.user.username}</p>
            <h1 className="display mt-1 text-[34px] leading-none text-chalk sm:text-5xl">Your next move.</h1>
            <span className="mt-3 block h-0.5 w-12 bg-signal" aria-hidden="true" />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/workouts"><Button icon="Dumbbell">Log workout</Button></Link>
          <Link href="/sessions"><Button variant="ghost" icon="Play">Guided sessions</Button></Link>
        </div>
      </div>
      <dl className="relative mt-5 grid grid-cols-2 gap-px border-t border-line bg-line pt-px sm:grid-cols-4">
        {[
          { label: "Level", value: `Lv ${data.level.level}` },
          { label: "Day streak", value: data.streak.current },
          { label: "Sets this week", value: data.setsThisWeek },
          { label: "Minutes today", value: Math.round(data.todayMinutes) },
        ].map((item) => (
          <div key={item.label} className="bg-surface/80 px-3 py-2.5">
            <dd className="font-sans text-lg font-semibold leading-none tabular-nums text-chalk">{item.value}</dd>
            <dt className="mono-label mt-1.5">{item.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The focal action: today's plan day, with the exact sets to log. */
function TodaySession({ data }: { data: HomeData }) {
  const plan = data.activePlan;
  const dayIndex = plan ? data.workoutSessions.length % Math.max(1, plan.days.length) : 0;
  const day = plan?.days[dayIndex];
  const href = plan ? `/workouts?plan=${plan.id}&day=${dayIndex}&tab=log` : "/workouts?tab=plans";

  return (
    <Card className="frame p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-code">Today&apos;s session</p>
          <h2 className="display mt-1 text-3xl leading-none text-chalk">
            {day ? day.name : "Pick a program"}
          </h2>
        </div>
        <span className="mono-label shrink-0 border border-line px-2 py-1">
          {plan ? `${dayIndex + 1}/${plan.days.length}` : "—"}
        </span>
      </div>
      <p className="mt-2 text-xs text-muted">
        {plan ? `${plan.name} · ${plan.goal}` : "A structured plan keeps the next decision simple."}
      </p>

      {day ? (
        <ol className="mt-4 divide-y divide-line border-y border-line">
          {day.exercises.map((entry, index) => {
            const guide = EXERCISE_GUIDES.find((g) => g.id === entry.exerciseId);
            return (
              <li key={`${entry.exerciseId}-${index}`} className="flex items-baseline gap-3 py-2.5">
                <span className="mono-label w-5 shrink-0 text-signal-300">{String(index + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-chalk">{guide?.name ?? entry.exerciseId}</span>
                <span className="mono-label shrink-0">{entry.sets} × {entry.reps}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="mt-4 border-y border-line py-4 text-xs text-muted">
          Choose from four structured programs, or build your own routine.
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Link href={href}><Button icon="Play">{day ? "Start this session" : "Choose a plan"}</Button></Link>
        <Link href="/workouts?tab=plans"><Button variant="ghost" icon="ListTodo">All plans</Button></Link>
      </div>
    </Card>
  );
}

function TrainingSnapshot({ data }: { data: HomeData }) {
  const prs = useMemo(() => personalRecords(data.workoutSessions), [data.workoutSessions]);
  return (
    <section>
      <SectionHeader code="Snapshot" title="The work adds up" action={<SectionLink href="/progress">Progress</SectionLink>} />
      <div className="ruled-grid mt-4 grid-cols-3">
        {[
          { value: data.setsThisWeek, label: "Sets this week" },
          { value: prs.length, label: "Personal records" },
          { value: data.activePlan?.days.length ?? 0, label: "Plan days" },
        ].map((item) => (
          <div key={item.label} className="bg-surface p-3 sm:p-4">
            <p className="font-sans text-3xl font-semibold leading-none tabular-nums text-signal-300">{item.value}</p>
            <p className="mono-label mt-2 leading-snug">{item.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function OpenLoop({ data, onOpen }: { data: HomeData; onOpen: (q: Quest) => void }) {
  const remaining = data.daily.length - data.dailyDone;
  const next = data.daily.find((q) => !data.userQuests.find((u) => u.questId === q.id && u.state === "completed")) ?? data.daily[0];
  return (
    <section className="border-y border-line py-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-code">Optional loop</p>
          <p className="display mt-1 text-2xl leading-tight text-chalk">
            {data.activeQuest ? "Finish what you started" : remaining > 0 ? `${remaining} challenge${remaining === 1 ? "" : "s"} left` : "Today's set is closed"}
          </p>
        </div>
        <Icon name="Zap" size={18} className="shrink-0 text-signal-300" />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <ProgressBar value={(data.dailyDone / Math.max(1, data.daily.length)) * 100} className="flex-1" />
        <span className="mono-label text-[9px]">{data.dailyDone}/{data.daily.length}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {data.activeQuest ? (
          <Button size="sm" variant="ghost" onClick={() => onOpen(data.activeQuest!)}>Review active challenge</Button>
        ) : next ? (
          <Button size="sm" variant="ghost" onClick={() => onOpen(next)}>Pick the next challenge</Button>
        ) : null}
        <Link href="/quests"><Button size="sm" variant="subtle" icon="ChevronRight">All challenges</Button></Link>
      </div>
    </section>
  );
}

function GuidedSessions() {
  return (
    <section>
      <SectionHeader code="Press play" title="Follow a session" action={<SectionLink href="/sessions">Explore</SectionLink>} />
      <div className="scroll-thin -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {FOLLOW_SESSIONS.slice(0, 4).map((session) => (
          <Link
            key={session.id}
            href={`/session/${session.id}`}
            className="group w-48 shrink-0 overflow-hidden border border-line bg-surface transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div className="relative h-24 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={session.exercises[0].poster} alt="" className="h-full w-full object-cover opacity-90 transition-transform duration-500 ease-out group-hover:scale-[1.05]" />
              <span className="absolute inset-0 bg-gradient-to-t from-bg/95 via-bg/20 to-transparent" />
              <span className="absolute left-2 top-2 border border-line-strong/40 bg-bg/85 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest text-chalk">{session.level}</span>
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-9 w-9 items-center justify-center border-2 border-signal bg-bg/85 text-signal-300"><Icon name="Play" size={14} /></span>
              </span>
              <span className="absolute bottom-2 right-2 font-mono text-[9px] uppercase tracking-widest text-chalk">{session.minutes} min</span>
            </div>
            <div className="p-2.5">
              <p className="mono-label truncate">{session.focus}</p>
              <p className="mt-1 truncate text-sm font-medium text-chalk">{session.title}</p>
              <p className="mono-label mt-1 text-[9px]">{session.exercises.length} exercises</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const data = useHomeData();
  const [selected, setSelected] = useState<Quest | null>(null);
  const joined = data.challenges.filter((c) => c.joined);
  const nextDay = data.activePlan?.days[data.workoutSessions.length % Math.max(1, data.activePlan.days.length)];

  return (
    <div className="space-y-7">
      <Masthead data={data} />

      <div className="grid grid-cols-1 gap-6 lg:grid-12 lg:gap-6">
        {/* Primary column — the action, the week, then discovery. */}
        <div className="col-span-full space-y-6 lg:col-span-7">
          <TodaySession data={data} />
          <WeeklyGoal />
          <GuidedSessions />
          <ReferenceBodyFocus />
        </div>

        {/* Secondary column — evidence, recovery, optional layer. */}
        <aside className="col-span-full space-y-6 lg:col-span-5">
          <TrainingSnapshot data={data} />
          <ReadinessCard />

          {nextDay && (
            <p className="border-l-2 border-signal pl-3 text-xs text-muted">
              Next up: <span className="text-chalk">{nextDay.name}</span> · {nextDay.exercises.length} exercises.{" "}
              <Link href={`/workouts?plan=${data.activePlan!.id}&day=${data.workoutSessions.length % Math.max(1, data.activePlan!.days.length)}&tab=log`} className="text-signal-300 hover:underline">
                Log it →
              </Link>
            </p>
          )}

          <OpenLoop data={data} onOpen={setSelected} />

          <section>
            <SectionHeader
              code="Optional"
              title="Daily challenges"
              action={
                <span className="flex shrink-0 items-center gap-3">
                  <SectionLink href="/quests">All</SectionLink>
                  <SectionLink href="/quest-map">Map</SectionLink>
                </span>
              }
            />
            <div className="mt-4 grid gap-3">
              {data.daily.slice(0, 2).map((quest) => (
                <QuestCard
                  key={quest.id}
                  quest={quest}
                  entry={data.userQuests.find((u) => u.questId === quest.id)}
                  onOpen={() => setSelected(quest)}
                />
              ))}
            </div>
          </section>

          <section>
            <SectionHeader code="Together" title="Community" action={<SectionLink href="/community">Open</SectionLink>} />
            <div className="mt-4 space-y-3">
              {joined.length > 0 ? (
                joined.slice(0, 1).map((challenge) => <ChallengeCard key={challenge.id} challenge={challenge} />)
              ) : (
                <div className="border border-line bg-surface p-4 text-xs text-muted">
                  Join a shared challenge, or follow along with the community feed.
                  <Link href="/community" className="mt-2 block font-semibold text-signal-300 hover:underline">Open Community →</Link>
                </div>
              )}
            </div>
          </section>

          <ChallengeCarousel />

          <section>
            <SectionHeader code="For you" title="Recommended" subtitle={data.recLabel} />
            <div className="mt-4 divide-y divide-line border-y border-line">
              {data.recommended.length === 0 ? (
                <EmptyState icon="Moon" title="Recovery day" description="Try a shorter time budget or turn off recovery mode in Settings." />
              ) : data.recommended.slice(0, 2).map((q) => (
                <button key={q.id} onClick={() => setSelected(q)} className="flex min-h-12 w-full items-center gap-3 py-3 text-left transition-colors hover:bg-surface">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-signal-500/10 text-signal-300"><Icon name={q.icon} size={16} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-chalk">{q.title}</span>
                    <span className="block text-[11px] text-muted">{q.category} · ~{q.durationMinutes} min · {q.xpReward} XP</span>
                  </span>
                  <Icon name="ChevronRight" size={15} className="text-muted" />
                </button>
              ))}
            </div>
          </section>

          <section>
            <SectionHeader code="Experience" title="Level progress" action={<SectionLink href="/achievements">Badges</SectionLink>} />
            <div className="mt-4"><XPProgressBar /></div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/achievements"><Button size="sm" variant="ghost" icon="Trophy">{data.achievementCount} badges</Button></Link>
              <Link href="/profile"><Button size="sm" variant="subtle" icon="User">Profile</Button></Link>
            </div>
          </section>
        </aside>
      </div>

      {!data.onboardingDone && (
        <Link href="/onboarding">
          <Card className="flex items-center gap-3 border-signal-400/30 p-4" interactive>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-signal-500/10 text-signal-300"><Icon name="Sparkles" size={17} /></span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-chalk">Personalise your training</span>
              <span className="block text-[11px] text-muted">60-second setup — optional and skippable.</span>
            </span>
            <Icon name="ChevronRight" size={16} className="text-muted" />
          </Card>
        </Link>
      )}

      <QuestDetailModal quest={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
