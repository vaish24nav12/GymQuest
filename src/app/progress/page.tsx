"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Badge, Button, Card, ConfirmDialog, SectionTitle } from "@/components/ui";
import { XPProgressBar, AchievementCard, ActivityCard } from "@/components/game";
import { ActivityTimer, ConsistencyCalendar, WeeklyActivityChart, XPHistoryChart } from "@/components/charts";
import { useGymStore, useLevel, useStreak } from "@/lib/store";
import { cn, relativeTime } from "@/lib/utils";
import {
  EXERCISE_GUIDES, MUSCLE_GROUPS, exerciseHistory, personalRecords,
  trainingStreak, weeklyVolume,
} from "@/lib/workouts";

export default function ProgressPage() {
  const sessions = useGymStore((s) => s.sessions);
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const plans = useGymStore((s) => s.workoutPlans);
  const activePlanId = useGymStore((s) => s.activePlanId);
  const transactions = useGymStore((s) => s.transactions);
  const unlocked = useGymStore((s) => s.unlockedAchievements);
  const restDates = useGymStore((s) => s.restDates);
  const declareRestDay = useGymStore((s) => s.declareRestDay);
  const isDemo = useGymStore((s) => s.isDemo);
  const level = useLevel();
  const gameStreak = useStreak();
  const [confirmRest, setConfirmRest] = useState(false);
  const [exerciseId, setExerciseId] = useState(EXERCISE_GUIDES[0].id);
  const restedToday = restDates.includes(new Date().toISOString().slice(0, 10));
  const hasSeed = useMemo(() => sessions.some((session) => session.id.startsWith("seed-")), [sessions]);

  const allSets = useMemo(() => workoutSessions.flatMap((s) => s.sets), [workoutSessions]);
  const prs = useMemo(() => personalRecords(workoutSessions), [workoutSessions]);
  const weeks = useMemo(() => weeklyVolume(workoutSessions, 4), [workoutSessions]);
  const trainStreak = useMemo(() => trainingStreak(workoutSessions), [workoutSessions]);
  const history = useMemo(() => exerciseHistory(workoutSessions, exerciseId), [workoutSessions, exerciseId]);
  const tonnage = allSets.reduce((sum, set) => sum + set.weight * set.reps, 0);
  const activePlan = plans.find((p) => p.id === activePlanId);
  const latest = weeks[weeks.length - 1];
  const maxMuscle = Math.max(1, ...MUSCLE_GROUPS.map((m) => latest?.byMuscle[m] ?? 0));
  const maxEstimate = Math.max(1, ...history.map((h) => h.estimate));

  return (
    <div className="space-y-8">
      <div className="photo-lift frame reveal p-5 sm:p-7">
        <p className="section-code">Progress</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">Progress, <span className="text-signal-300">measured by your log.</span></h1>
        <p className="mt-3 text-sm text-muted">Everything below comes from sets you logged.</p>
        {isDemo && hasSeed && (
          <p className="mt-4 flex items-start gap-2 border-l-2 border-ember-400 bg-surface-2 px-3 py-2 text-[11px] leading-relaxed text-muted">
            <Icon name="Info" size={13} className="mt-0.5 shrink-0 text-ember-400" />
            <span>
              <strong className="font-semibold text-chalk">Demo Mode sample history.</strong> Activity charts and the calendar are seeded examples. Sets, records and volume start at zero and only grow from what you log.
            </span>
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/workouts"><Button size="sm" icon="Dumbbell">Log workout</Button></Link>
          <Link href="/workouts?tab=progress"><Button size="sm" variant="ghost" icon="TrendingUp">Training data</Button></Link>
        </div>
      </div>

      {/* Four ruled KPI cells: one continuous ruled surface, not four shells. */}
      <div className="ruled-grid grid-cols-2 sm:grid-cols-4">
        {[
          { icon: "Flame", value: trainStreak, label: "Training day streak", hint: "Consecutive logged days" },
          { icon: "Dumbbell", value: allSets.length, label: "Sets logged", hint: "All time" },
          { icon: "Trophy", value: prs.length, label: "Personal records", hint: "Exercises with a best" },
          { icon: "Activity", value: tonnage.toLocaleString(), label: "Total kg-reps", hint: "Cumulative volume" },
        ].map((item) => (
          <div key={item.label} className="bg-surface p-4 sm:p-5">
            <Icon name={item.icon} size={17} className="text-signal-300" />
            <p className="mt-3 font-sans text-3xl font-semibold tabular-nums leading-none text-chalk sm:text-4xl">{item.value}</p>
            <p className="mono-label mt-2">{item.label}</p>
            <p className="mt-1 text-[10px] text-dim">{item.hint}</p>
          </div>
        ))}
      </div>

      {/* Analysis — charts hold eight columns, rhythm and recovery hold four. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-12 lg:gap-6">
        <Card className="frame col-span-full p-5 lg:col-span-8">
          <SectionTitle eyebrow="Volume" title="Weekly sets by muscle" />
          {latest ? (
            <div className="mt-4 space-y-2">
              {MUSCLE_GROUPS.map((muscle) => {
                const count = latest.byMuscle[muscle] ?? 0;
                return (
                  <div key={muscle} className="flex items-center gap-3">
                    <span className="mono-label w-20 shrink-0">{muscle}</span>
                    <div className="h-2 flex-1 bg-surface-3"><div className="h-full bg-signal" style={{ width: `${(count / maxMuscle) * 100}%` }} /></div>
                    <span className="mono-label w-8 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          ) : <p className="mt-3 text-xs text-muted">No sets logged yet. <Link href="/workouts" className="text-signal-300">Start your log →</Link></p>}
          <div className="mt-6 grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {weeks.map((week) => (
              <div key={week.key} className="bg-surface-2 p-3">
                <p className="mono-label">{week.label}</p>
                <p className="mt-2 font-sans text-2xl font-semibold tabular-nums text-chalk">{week.sets}</p>
                <p className="mono-label">{Math.round(week.total).toLocaleString()} kg-reps</p>
              </div>
            ))}
          </div>
        </Card>

        <aside className="col-span-full space-y-6 lg:col-span-4">
          <ConsistencyCalendar days={49} />
          <Card className="p-5">
            <SectionTitle
              eyebrow="Recovery"
              title="Rest is part of training"
              action={<Button variant="ghost" size="sm" icon="Moon" disabled={restedToday} onClick={() => setConfirmRest(true)}>{restedToday ? "Rest day recorded" : "Declare rest day"}</Button>}
            />
            <p className="mt-2 text-xs text-muted">{restedToday ? "Today is marked as recovery." : "Recovery lets the work you logged actually count."}</p>
          </Card>
        </aside>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-12 lg:gap-6">
        <Card className="col-span-full p-5 lg:col-span-7">
          <SectionTitle eyebrow="Records" title="Personal bests" subtitle="Estimated 1RM from your best logged set." />
          {prs.length === 0 ? (
            <p className="text-xs text-muted">Log a weighted set to establish your first personal record.</p>
          ) : (
            <div className="divide-y divide-line">
              {prs.slice(0, 6).map((pr) => (
                <div key={pr.exerciseId} className="flex items-center gap-3 py-3">
                  <span className="flex h-9 w-9 items-center justify-center bg-surface-2 text-signal-300"><Icon name="Trophy" size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-chalk">{pr.exerciseName}</p>
                    <p className="mono-label">{pr.weight} kg × {pr.reps} reps · {new Date(pr.date).toLocaleDateString()}</p>
                  </div>
                  <span className="font-sans text-xl font-semibold tabular-nums text-signal-300">{pr.estimate}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="col-span-full p-5 lg:col-span-5">
          <SectionTitle eyebrow="One lift" title="Progress over time" subtitle="Estimated 1RM per set — beat the line, not anyone else." />
          <div className="mt-4">
            <ExercisePicker value={exerciseId} onChange={(guide) => setExerciseId(guide.id)} label="Charting" />
          </div>
          {history.length === 0 ? (
            <p className="mt-4 text-xs text-muted">No logged sets for this lift yet.</p>
          ) : (
            <div className="mt-4 space-y-2">
              {history.slice(-8).map((point, i) => (
                <div key={`${point.date}-${i}`} className="flex items-center gap-3">
                  <span className="mono-label w-16 shrink-0">{point.date.slice(5)}</span>
                  <div className="h-3 flex-1 bg-surface-2"><div className="h-full bg-signal" style={{ width: `${(point.estimate / maxEstimate) * 100}%` }} /></div>
                  <span className="mono-label w-20 text-right">{point.estimate} · {point.reps}×{point.weight}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <SectionTitle
          eyebrow="Plan"
          title={activePlan ? activePlan.name : "No active plan"}
          action={<Link href="/workouts"><Button size="sm" variant="ghost" icon="ListTodo">Open plans</Button></Link>}
        />
        {activePlan && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activePlan.days.map((day) => (
              <div key={day.name} className="bg-surface-2 p-3">
                <p className="mono-label">{day.name.toUpperCase()}</p>
                {day.exercises.map((e) => {
                  const guide = EXERCISE_GUIDES.find((g) => g.id === e.exerciseId);
                  return <p key={e.exerciseId} className="mt-1 text-xs text-chalk">{guide?.name ?? e.exerciseId} · {e.sets}×{e.reps} · {e.restSeconds}s</p>;
                })}
              </div>
            ))}
          </div>
        )}
      </Card>

      <section>
        <SectionTitle eyebrow="History" title="Recent sessions" action={<Link href="/workouts"><Button size="sm" variant="subtle" icon="Dumbbell">Log workout</Button></Link>} />
        <div className="grid grid-cols-1 gap-4 lg:grid-12 lg:gap-6">
          <Card className="col-span-full p-5 lg:col-span-7">
            <div className="space-y-2">
              {workoutSessions.slice(0, 6).map((session) => (
                <div key={session.id} className="flex items-center gap-3 border-b border-line bg-surface-2 p-3 last:border-b-0">
                  <span className="flex h-8 w-8 items-center justify-center bg-surface text-signal-300"><Icon name="Dumbbell" size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-chalk">{session.planName ?? "Workout session"}</p>
                    <p className="mono-label">{new Date(session.startedAt).toLocaleDateString()} · {session.sets.length} sets</p>
                  </div>
                </div>
              ))}
              {workoutSessions.length === 0 && <p className="text-xs text-muted">Your first session will appear here.</p>}
            </div>
          </Card>
          <div className="col-span-full space-y-6 lg:col-span-5">
            <ActivityTimer />
            <Card className="p-5">
              <SectionTitle eyebrow="History" title="Other activity" />
              <div className="space-y-2">{sessions.slice(0, 4).map((s) => <ActivityCard key={s.id} session={s} />)}</div>
            </Card>
          </div>
        </div>
      </section>

      <details className="group panel">
        <summary className="flex cursor-pointer list-none items-center justify-between p-5 text-sm font-semibold text-chalk">
          <span className="flex items-center gap-2"><Icon name="Sparkles" size={16} className="text-signal-300" /> Optional progression: XP, badges & streaks</span>
          <Icon name="ChevronRight" size={16} className="transition-transform group-open:rotate-90" />
        </summary>
        <div className="space-y-6 border-t border-line p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <WeeklyActivityChart />
            <XPHistoryChart />
          </div>
          <Card className="p-5">
            <SectionTitle eyebrow="Level" title={`Level ${level.level}: ${level.title}`} subtitle={`${level.xpIntoLevel} of ${level.xpForNext} XP toward the next level.`} />
            <XPProgressBar />
            <div className="mt-4 flex flex-wrap gap-4">
              <span className="mono-label">Total XP {level.currentXp}</span>
              <span className="mono-label">Best streak {gameStreak.longest} days</span>
              <span className="mono-label">Rest days {restDates.length}</span>
            </div>
          </Card>
          <section>
            <SectionTitle eyebrow="Milestones" title="Badge gallery" subtitle={`${unlocked.length} unlocked`} action={<Link href="/achievements"><Button size="sm" variant="subtle">Gallery</Button></Link>} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {unlocked.map((u) => <AchievementCard key={u.achievementId} id={u.achievementId} unlockedAt={u.unlockedAt} />)}
            </div>
          </section>
          <Card className="p-5">
            <SectionTitle eyebrow="Rewards" title="Recent XP" subtitle="Every reward is capped and never buys an advantage." />
            <div className="space-y-2">
              {transactions.slice(-6).reverse().map((t) => (
                <div key={t.id} className="flex items-center gap-3 border border-line bg-surface-2 p-3">
                  <span className="flex h-8 w-8 items-center justify-center bg-signal-50 text-signal-300"><Icon name="Sparkles" size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-ink">{t.reason}</span>
                    <span className="block text-[10px] text-muted">{relativeTime(t.createdAt)}</span>
                  </span>
                  <Badge tone="mint">+{t.amount} XP</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </details>

      <ConfirmDialog
        open={confirmRest}
        title="Record a rest day?"
        message="This marks today as intentional recovery. You keep your streak grace and lose no XP."
        confirmLabel="Record rest day"
        onCancel={() => setConfirmRest(false)}
        onConfirm={() => { declareRestDay(); setConfirmRest(false); }}
      />
    </div>
  );
}
