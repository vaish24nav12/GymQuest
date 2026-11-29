"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Card, EmptyState, ProgressBar, SectionTitle } from "@/components/ui";
import { ExercisePreviewModal } from "@/components/ExercisePreviewModal";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Icon } from "@/components/Icon";
import { useGymStore } from "@/lib/store";
import {
  EXERCISE_GUIDES, MUSCLE_GROUPS, PREBUILT_PLANS, exerciseHistory, lastSetFor,
  personalRecords, suggestNext, trainingStreak, weeklyVolume,
  type ExerciseGuide, type PlanGoal, type WorkoutPlan, type WorkoutSession,
} from "@/lib/workouts";
import { cn, formatDuration } from "@/lib/utils";

type Tab = "log" | "plans" | "timers" | "progress";

export default function WorkoutsPage() {
  const [tab, setTab] = useState<Tab>("log");
  const sets = useGymStore((s) => s.workoutSessions);
  const plans = useGymStore((s) => s.workoutPlans);
  const activePlanId = useGymStore((s) => s.activePlanId);
  const logSet = useGymStore((s) => s.logSet);
  const savePlan = useGymStore((s) => s.savePlan);
  const setActivePlan = useGymStore((s) => s.setActivePlan);
  const training = useGymStore((s) => s.trainingProfile);

  const [exercise, setExercise] = useState<ExerciseGuide>(EXERCISE_GUIDES[0]);
  const [reps, setReps] = useState(8);
  const [weight, setWeight] = useState(0);
  const [rest, setRest] = useState(training.defaultRestSeconds);
  const [restLeft, setRestLeft] = useState(0);
  const [guide, setGuide] = useState(false);
  const [analyticsExercise, setAnalyticsExercise] = useState(EXERCISE_GUIDES[0].id);
  const [planName, setPlanName] = useState("My routine");
  const [goal, setGoal] = useState<PlanGoal>("strength");

  const last = useMemo(() => lastSetFor(sets, exercise.id), [sets, exercise.id]);
  const nextSetNumber = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const live = sets.find((s) => s.id.startsWith("live-") && s.startedAt.slice(0, 10) === today);
    return (live?.sets.filter((set) => set.exerciseId === exercise.id).length ?? 0) + 1;
  }, [sets, exercise.id]);
  const suggestion = useMemo(() => suggestNext(last, training.weightIncrement), [last, training.weightIncrement]);
  const displayWeight = (kg: number) => training.unit === "lb" ? Math.round(kg * 2.20462 * 10) / 10 : kg;
  const storeWeight = (value: number) => training.unit === "lb" ? Math.round((value / 2.20462) * 100) / 100 : value;
  const suggestionNote = last
    ? `Last time: ${last.reps} reps × ${displayWeight(last.weight)} ${training.unit}. Add ${training.weightIncrement} ${training.unit} when reps are solid.`
    : suggestion.note;

  // Deep links: ?exercise=id&tab=progress from the library, and
  // ?plan=id&day=n&tab=log from Home / Explore "start today's session".
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    if (requestedTab === "log" || requestedTab === "plans" || requestedTab === "timers" || requestedTab === "progress") {
      setTab(requestedTab);
    }
    const requestedExercise = EXERCISE_GUIDES.find((guide) => guide.id === params.get("exercise"));
    if (requestedExercise) { setExercise(requestedExercise); setAnalyticsExercise(requestedExercise.id); }

    const plan = plans.find((entry) => entry.id === params.get("plan"));
    if (plan) {
      setActivePlan(plan.id);
      const dayParam = params.get("day");
      const dayIndex = dayParam === null ? 0 : Number(dayParam);
      const day = Number.isFinite(dayIndex) ? plan.days[dayIndex] : plan.days[0];
      const first = day?.exercises[0]?.exerciseId;
      const guide = first ? EXERCISE_GUIDES.find((entry) => entry.id === first) : undefined;
      if (guide) { setExercise(guide); setAnalyticsExercise(guide.id); }
      if (requestedTab === null) setTab("log");
    }
  }, [plans, setActivePlan]);

  useEffect(() => { setReps(suggestion.reps); setWeight(displayWeight(suggestion.weight)); }, [suggestion.reps, suggestion.weight, training.unit]);
  useEffect(() => {
    if (restLeft <= 0) return;
    const id = setInterval(() => setRestLeft((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(id);
  }, [restLeft]);

  const activePlan = plans.find((p) => p.id === activePlanId);
  const recentSets = sets.flatMap((s) => s.sets).slice(-8).reverse();

  const buildPlan = () => {
    const plan: WorkoutPlan = {
      id: `custom-${Date.now()}`,
      name: planName.trim() || "My routine",
      goal,
      custom: true,
      createdAt: new Date().toISOString(),
      days: [{ name: "Day 1", exercises: [
        { exerciseId: "goblet-squat", sets: 3, reps: 8, restSeconds: 90 },
        { exerciseId: "row", sets: 3, reps: 10, restSeconds: 90 },
      ] }],
    };
    savePlan(plan);
    setActivePlan(plan.id);
  };

  return (
    <div className="space-y-8">
      <div className="photo-lift frame border border-line p-5 sm:p-7">
        <p className="section-code">Training floor</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">Log the work. <span className="text-signal-300">Own the progress.</span></h1>
        <p className="mt-3 max-w-xl text-sm text-muted">Sets, reps, load and rest — with history that supports progressive overload. No body metrics, no comparison.</p>
        <div className="mt-4"><Link href="/sessions"><Button size="sm" icon="Play">Follow a guided session</Button></Link></div>
      </div>

      <SegmentedTabs tabs={[
        { id: "log", label: "Workout log", icon: "Dumbbell" },
        { id: "plans", label: "Plans", icon: "ListTodo" },
        { id: "timers", label: "Timers", icon: "Clock" },
        { id: "progress", label: "Training data", icon: "TrendingUp" },
      ]} value={tab} onChange={(v) => setTab(v as Tab)} />

      {tab === "log" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="p-5">
              <SectionTitle eyebrow="Exercise" title={exercise.name} subtitle={`${exercise.level} · ${exercise.equipment} · ${exercise.muscles.join(", ")}`} />
              <div className="mt-4">
                <ExercisePicker value={exercise.id} onChange={setExercise} label="Logging" />
              </div>
              <button onClick={() => setGuide(true)} className="mt-3 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-signal-300">
                View form guide <Icon name="ChevronRight" size={13} />
              </button>
              <div className="mt-4 border-l-2 border-signal bg-surface-2 p-3">
                <p className="mono-label">Previous set</p>
                {last ? (
                  <p className="mt-1 text-sm text-chalk">{last.reps} reps × {displayWeight(last.weight)} {training.unit} <span className="text-muted">· {new Date(last.completedAt).toLocaleDateString()}</span></p>
                ) : (
                  <p className="mt-1 text-xs text-muted">No history for this lift yet. Your first set starts the log.</p>
                )}
                <p className="mt-2 text-xs text-signal-300">{suggestionNote}</p>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <NumberField label="Reps" value={reps} onChange={setReps} />
                <NumberField label={`Weight (${training.unit})`} value={weight} onChange={setWeight} step={training.weightIncrement} />
                <NumberField label="Rest (sec)" value={rest} onChange={setRest} step={15} />
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button icon="Plus" onClick={() => { logSet({ exerciseId: exercise.id, exerciseName: exercise.name, setNumber: nextSetNumber, reps, weight: storeWeight(weight), restSeconds: rest }); if (training.autoRestTimer) setRestLeft(rest); }}>Log set</Button>
                {activePlan && <Badge tone="mint">{activePlan.name}</Badge>}
              </div>
            </Card>

            <Card className="p-5">
              <SectionTitle eyebrow="History" title="Recent sets" subtitle="Past sessions make the next decision obvious." />
              {recentSets.length === 0 ? (
                <EmptyState icon="Dumbbell" title="No sets yet" description="Log your first set to start a progressive-overload history." />
              ) : (
                <div className="motion-stagger divide-y divide-line">
                  {recentSets.map((set) => (
                    <div key={set.id} className="flex items-center gap-3 py-3">
                      <span className="flex h-9 w-9 items-center justify-center border border-line text-signal-300"><Icon name="TrendingUp" size={16} /></span>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-chalk">{set.exerciseName}</p>
                        <p className="mono-label">{set.reps} reps · {displayWeight(set.weight)} {training.unit} · {set.restSeconds}s rest</p>
                      </div>
                      <span className="text-[11px] text-muted">{new Date(set.completedAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="p-5">
              <SectionTitle eyebrow="Rest" title="Between sets" />
              <p className="font-sans text-6xl font-semibold leading-none tabular-nums text-signal-300 data-num">{restLeft > 0 ? `${restLeft}s` : "Ready"}</p>
              <p className="mt-2 text-xs text-muted">Rest is part of the work. Breathe, then continue when ready.</p>
              <div className="mt-4 flex gap-2">
                <Button size="sm" onClick={() => setRestLeft(rest)} icon="Play">Start rest</Button>
                <Button size="sm" variant="ghost" onClick={() => setRestLeft(0)}>Clear</Button>
              </div>
            </Card>
            <Card className="p-5">
              <SectionTitle eyebrow="Active plan" title={activePlan?.name ?? "None selected"} />
              {activePlan ? (
                <div className="space-y-3">
                  {activePlan.days.map((day) => (
                    <div key={day.name} className="border border-line p-3">
                      <p className="mono-label">{day.name}</p>
                      {day.exercises.map((e) => {
                        const guide = EXERCISE_GUIDES.find((g) => g.id === e.exerciseId);
                        return <p key={e.exerciseId} className="mt-1 text-xs text-chalk">{guide?.name ?? e.exerciseId} · {e.sets}×{e.reps}</p>;
                      })}
                    </div>
                  ))}
                </div>
              ) : <p className="text-xs text-muted">Choose a structured program in the Plans tab.</p>}
            </Card>
          </div>
        </div>
      )}

      {tab === "plans" && (
        <div className="space-y-6">
          <Card className="p-5">
            <SectionTitle eyebrow="Programs" title="Structured training" subtitle="Goals shape sessions — no calorie or body-weight targets." />
            <div className="grid gap-3 sm:grid-cols-3">
              {PREBUILT_PLANS.map((plan) => (
                <div key={plan.id} className="border border-line bg-surface-2 p-4">
                  <Badge tone="signal">{plan.goal}</Badge>
                  <p className="display mt-2 text-xl text-chalk">{plan.name}</p>
                  <p className="mono-label mt-1">{plan.days.length} days</p>
                  <Button size="sm" full className="mt-4" variant={activePlanId === plan.id ? "primary" : "primary"} onClick={() => { setActivePlan(plan.id); savePlan(plan); }}>
                    {activePlanId === plan.id ? "Active" : "Start Day"}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionTitle eyebrow="Custom" title="Build your own routine" />
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mono-label">Plan name</span>
                <input className="input-field mt-2" value={planName} onChange={(e) => setPlanName(e.target.value)} />
              </label>
              <div>
                <p className="mono-label">Goal</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["strength", "muscle", "conditioning"] as PlanGoal[]).map((item) => (
                    <button key={item} onClick={() => setGoal(item)} className={cn("chip border", goal === item ? "border-signal bg-signal text-on-signal" : "border-line bg-surface text-muted hover:border-line-strong hover:text-chalk")}>{item}</button>
                  ))}
                </div>
              </div>
            </div>
            <Button className="mt-5" icon="Plus" onClick={buildPlan}>Create and activate</Button>
          </Card>
          <TimerPanel />
        </div>
      )}

      {tab === "timers" && <TimerPanel />}
      {tab === "progress" && <TrainingAnalytics sessions={sets} initialExerciseId={analyticsExercise} />}

      <ExercisePreviewModal
        open={guide}
        onClose={() => setGuide(false)}
        exercise={exercise}
        reps={reps}
        onRepsChange={setReps}
        durationSeconds={30}
        mode="reps"
      />
    </div>
  );
}

function SegmentedTabs<T extends string>({ tabs, value, onChange }: {
  tabs: { id: T; label: string; icon?: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="scroll-thin flex gap-1 overflow-x-auto border border-line bg-surface-2 p-1" role="tablist">
      {tabs.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          onClick={() => onChange(item.id)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-colors",
            value === item.id ? "bg-signal text-on-signal" : "text-muted hover:bg-surface hover:text-chalk",
          )}
        >
          {item.icon && <Icon name={item.icon} size={14} />}
          {item.label}
        </button>
      ))}
    </div>
  );
}

function NumberField({ label, value, onChange, step = 1 }: { label: string; value: number; onChange: (n: number) => void; step?: number }) {
  return (
    <label className="block">
      <span className="mono-label">{label}</span>
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" variant="ghost" onClick={() => onChange(Math.max(0, Math.round((value - step) * 10) / 10))}>−</Button>
        <input type="number" className="input-field text-center font-display text-lg" value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <Button size="sm" variant="ghost" onClick={() => onChange(Math.round((value + step) * 10) / 10)}>+</Button>
      </div>
    </label>
  );
}

function TimerPanel() {
  const [mode, setMode] = useState<"rest" | "interval" | "circuit">("rest");
  const [work, setWork] = useState(30);
  const [rest, setRest] = useState(90);
  const [rounds, setRounds] = useState(4);
  const [left, setLeft] = useState(90);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<"work" | "rest">("rest");
  const [round, setRound] = useState(1);

  useEffect(() => {
    if (mode === "rest") { setLeft(rest); setPhase("rest"); }
    else { setLeft(work); setPhase("work"); }
    setRound(1); setRunning(false);
  }, [mode, rest, work]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((current) => {
      if (current > 1) return current - 1;
      if (phase === "work") { setPhase("rest"); return rest; }
      if (round < rounds) { setRound((r) => r + 1); setPhase("work"); return work; }
      setRunning(false); return 0;
    }), 1000);
    return () => clearInterval(id);
  }, [running, phase, round, rounds, rest, work]);

  return (
    <Card className="p-5">
      <SectionTitle eyebrow="Timers" title="Stay on pace" subtitle="Rest, intervals or circuits — the clock keeps time so you can focus on form." />
      <div className="flex flex-wrap gap-2">
        {(["rest", "interval", "circuit"] as const).map((item) => (
          <button key={item} onClick={() => setMode(item)} className={cn("chip border", mode === item ? "border-signal bg-signal text-on-signal" : "border-line bg-surface text-muted hover:border-line-strong hover:text-chalk")}>{item}</button>
        ))}
      </div>
      <div className="mt-6 text-center">
        <p className="font-sans text-7xl font-semibold leading-none tabular-nums text-signal-300 data-num">{formatDuration(left)}</p>
        {mode !== "rest" && <p className="mono-label mt-2">Round {round} / {rounds} · {phase}</p>}
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button icon={running ? "Pause" : "Play"} onClick={() => setRunning((v) => !v)}>{running ? "Pause" : "Start"}</Button>
        <Button variant="ghost" icon="RotateCcw" onClick={() => { setRunning(false); setLeft(mode === "rest" ? rest : work); setRound(1); setPhase(mode === "rest" ? "rest" : "work"); }}>Reset</Button>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {mode !== "rest" && <NumberField label="Work sec" value={work} onChange={setWork} step={5} />}
        <NumberField label="Rest sec" value={rest} onChange={setRest} step={5} />
        {mode !== "rest" && <NumberField label="Rounds" value={rounds} onChange={setRounds} />}
      </div>
    </Card>
  );
}

function TrainingAnalytics({ sessions, initialExerciseId }: { sessions: WorkoutSession[]; initialExerciseId: string }) {
  const [exerciseId, setExerciseId] = useState(initialExerciseId);
  useEffect(() => setExerciseId(initialExerciseId), [initialExerciseId]);
  const prs = useMemo(() => personalRecords(sessions), [sessions]);
  const weeks = useMemo(() => weeklyVolume(sessions, 4), [sessions]);
  const streak = useMemo(() => trainingStreak(sessions), [sessions]);
  const history = useMemo(() => exerciseHistory(sessions, exerciseId), [sessions, exerciseId]);
  const allSets = sessions.flatMap((s) => s.sets);
  const tonnage = allSets.reduce((sum, set) => sum + set.weight * set.reps, 0);
  const latest = weeks[weeks.length - 1];
  const maxMuscle = Math.max(1, ...MUSCLE_GROUPS.map((m) => latest?.byMuscle[m] ?? 0));
  const maxEstimate = Math.max(1, ...history.map((h) => h.estimate));

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <SectionTitle eyebrow="Training data" title="Progress you can act on" subtitle="Sets, load and personal records from your own log — no body metrics or comparison." />
        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          {[
            { value: streak, label: "Day streak" },
            { value: allSets.length, label: "Sets logged" },
            { value: prs.length, label: "Exercises PR'd" },
            { value: tonnage.toLocaleString(), label: "Total kg-reps" },
          ].map((item) => (
            <div key={item.label} className="bg-surface p-4">
              <p className="font-sans text-3xl font-semibold leading-none tabular-nums text-chalk data-num">{item.value}</p>
              <p className="mono-label mt-2">{item.label}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle eyebrow="Volume" title="Weekly sets by muscle" subtitle="The dose that drives adaptation — count sets, not calories." />
        {latest ? (
          <div className="mt-4 space-y-2">
            {MUSCLE_GROUPS.map((muscle) => {
              const count = latest.byMuscle[muscle] ?? 0;
              return (
                <div key={muscle} className="flex items-center gap-3">
                  <span className="mono-label w-20 shrink-0">{muscle}</span>
                  <div className="h-2 flex-1 bg-surface-2"><div className="h-full bg-signal" style={{ width: `${(count / maxMuscle) * 100}%` }} /></div>
                  <span className="mono-label w-8 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        ) : <p className="text-xs text-muted">No sets logged yet.</p>}
        <div className="mt-5 grid gap-2 sm:grid-cols-4">
          {weeks.map((week) => (
            <div key={week.key} className="border border-line bg-surface-2 p-3">
              <p className="mono-label">{week.label}</p>
              <p className="font-sans mt-2 text-2xl font-semibold tabular-nums text-chalk data-num">{week.sets}</p>
              <p className="mono-label">sets · {Math.round(week.total).toLocaleString()} kg-reps</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle eyebrow="Records" title="Personal bests" subtitle="Estimated 1RM from your best logged set." />
          {prs.length === 0 ? (
            <EmptyState icon="Trophy" title="No records yet" description="Log a weighted set to establish your first personal best." />
          ) : (
            <div className="divide-y divide-line">
              {prs.slice(0, 6).map((pr) => (
                <div key={pr.exerciseId} className="flex items-center gap-3 py-3">
                  <span className="flex h-9 w-9 items-center justify-center border border-line text-signal-300"><Icon name="Trophy" size={15} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-chalk">{pr.exerciseName}</p>
                    <p className="mono-label">{pr.weight} kg × {pr.reps} reps · {new Date(pr.date).toLocaleDateString()}</p>
                  </div>
                  <span className="font-sans text-xl font-semibold tabular-nums text-signal-300 data-num">{pr.estimate}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle eyebrow="One lift" title="Progress over time" subtitle="Estimated 1RM per logged set — beat the line, not anyone else." />
          <div className="mt-4">
            <ExercisePicker value={exerciseId} onChange={(guide) => setExerciseId(guide.id)} label="Charting" />
          </div>
          {history.length === 0 ? (
            <EmptyState icon="TrendingUp" title="No history for this lift" description="Log a set on the Workout log tab and it will appear here." />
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
    </div>
  );
}
