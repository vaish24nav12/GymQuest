"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, SectionTitle } from "@/components/ui";
import { ReadinessCard } from "@/components/game";
import { useGymStore } from "@/lib/store";
import {
  EXERCISE_GUIDES, MUSCLE_GROUPS, PREBUILT_PLANS,
  type MuscleGroup, type WorkoutPlan,
} from "@/lib/workouts";
import { cn } from "@/lib/utils";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

interface WeekDay {
  day: string;
  rest: boolean;
  label: string;
  exercises: { exerciseId: string; sets: number; reps: number; restSeconds: number }[];
}

/** Distribute a plan's days across the week, with recovery between sessions. */
function buildWeek(plan: WorkoutPlan, days: number, focus: MuscleGroup[]): WeekDay[] {
  const active = new Set<number>();
  for (let i = 0; i < days; i += 1) active.add(Math.min(6, Math.round((i * 6) / Math.max(1, days - 1))));
  return DAYS.map((day, index) => {
    if (!active.has(index)) return { day, rest: true, label: "Recovery", exercises: [] };
    const source = plan.days[index % plan.days.length];
    const filtered = source.exercises.filter((exercise) => {
      const guide = EXERCISE_GUIDES.find((g) => g.id === exercise.exerciseId);
      return !focus.length || guide?.muscles.some((muscle) => focus.includes(muscle));
    });
    return {
      day,
      rest: false,
      label: source.name,
      exercises: filtered.length ? filtered : source.exercises,
    };
  });
}

export default function CoachPage() {
  const workoutPlans = useGymStore((s) => s.workoutPlans);
  const activePlanId = useGymStore((s) => s.activePlanId);
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const training = useGymStore((s) => s.trainingProfile);
  const updateTrainingProfile = useGymStore((s) => s.updateTrainingProfile);

  const [planId, setPlanId] = useState(activePlanId ?? "strength-foundation");
  const [days, setDays] = useState(training.daysPerWeek);
  const [minutes, setMinutes] = useState(training.sessionMinutes);
  const [focus, setFocus] = useState<MuscleGroup[]>([]);
  const [week, setWeek] = useState<WeekDay[] | null>(null);

  const plan = workoutPlans.find((p) => p.id === planId) ?? PREBUILT_PLANS[0];
  const sessionCount = week?.filter((d) => !d.rest).length ?? 0;
  const plannedSets = week?.reduce((n, d) => n + d.exercises.length, 0) ?? 0;
  const recentSets = useMemo(() => {
    const cutoff = Date.now() - 7 * 86_400_000;
    return workoutSessions.flatMap((s) => s.sets).filter((set) => new Date(set.completedAt).getTime() > cutoff).length;
  }, [workoutSessions]);

  const generate = () => { updateTrainingProfile({ daysPerWeek: days, sessionMinutes: minutes }); setWeek(buildWeek(plan, days, focus)); };
  const toggleFocus = (muscle: MuscleGroup) =>
    setFocus((current) => current.includes(muscle) ? current.filter((m) => m !== muscle) : [...current, muscle]);

  return (
    <div className="space-y-6">
      <div className="panel-raised frame relative p-5 sm:p-7">
        <p className="section-code">Weekly training planner</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">
          A week that fits <span className="text-signal-300">your training.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          Build a week from a structured plan. Sessions list exercises, sets, reps and rest; recovery days are scheduled on purpose — never a missed day.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Badge tone="signal">Plan-led</Badge>
          <Badge tone="mint">Recovery built in</Badge>
          <Badge tone="ember">Adjust anytime</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <SectionTitle eyebrow="Setup" title="Shape your week" />
          <div>
            <p className="mono-label mb-2">Program</p>
            <div className="flex flex-wrap gap-2">
              {[...PREBUILT_PLANS, ...workoutPlans.filter((item) => item.custom)].map((item) => (
                <button key={item.id} onClick={() => setPlanId(item.id)} className={cn("chip border", planId === item.id ? "border-signal/60 bg-signal/15 text-chalk" : "border-line text-muted")}>
                  {item.name}
                </button>
              ))}
            </div>
          </div>
          <label className="mt-5 block">
            <span className="mono-label flex justify-between">Training days <span className="text-signal-300">{days}</span></span>
            <input type="range" min={2} max={6} value={days} onChange={(e) => setDays(Number(e.target.value))} className="mt-2 w-full accent-signal" aria-label="Training days per week" />
          </label>
          <label className="mt-5 block">
            <span className="mono-label flex justify-between">Minutes per session <span className="text-signal-300">{minutes}</span></span>
            <input type="range" min={30} max={90} step={15} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="mt-2 w-full accent-signal" aria-label="Minutes per session" />
          </label>
          <div className="mt-5">
            <p className="mono-label mb-2">Emphasise muscles (optional)</p>
            <div className="flex flex-wrap gap-2">
              {MUSCLE_GROUPS.filter((m) => m !== "Full body").map((muscle) => (
                <button key={muscle} onClick={() => toggleFocus(muscle)} className={cn("chip border", focus.includes(muscle) ? "border-signal/60 bg-signal/15 text-chalk" : "border-line text-muted")}>
                  {muscle}
                </button>
              ))}
            </div>
          </div>
          <Button full className="mt-6" icon="Calendar" onClick={generate}>Build my week</Button>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Ready-made programs and your custom routines can both be used here. Nothing is pushed to a calendar and no health data is collected.
          </p>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <ReadinessCard compact />
          {week ? (
            <>
              <Card className="flex flex-wrap items-center gap-4 p-4">
                <div className="display text-4xl leading-none text-signal-300">{sessionCount}<span className="text-base text-muted"> / 7</span></div>
                <div className="flex-1">
                  <p className="mono-label">Training days this week</p>
                  <p className="mt-1 text-xs text-muted">{7 - sessionCount} recovery days · {plannedSets} planned sets · {recentSets} sets logged in the last 7 days</p>
                </div>
                <Badge tone="mint" icon="Moon">Balanced</Badge>
              </Card>
              <div className="motion-stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {week.map((entry) => (
                  <Card key={entry.day} className={cn("flex flex-col p-4", entry.rest && "hatch")}>
                    <div className="flex items-center justify-between">
                      <span className="mono-label">{entry.day}</span>
                      {entry.rest ? <Badge tone="mint">Recovery</Badge> : <Badge tone="signal">{minutes} min</Badge>}
                    </div>
                    <div className="mt-3 flex h-9 w-9 items-center justify-center border border-signal-400/30 text-signal-300">
                      <Icon name={entry.rest ? "Moon" : "Dumbbell"} size={18} />
                    </div>
                    <p className="display mt-3 text-lg leading-tight text-chalk">{entry.label}</p>
                    {entry.rest ? (
                      <p className="mt-1 text-[11px] text-muted">Rest, mobility or a shorter session. Recovery is part of the plan.</p>
                    ) : (
                      <div className="mt-2 space-y-1">
                        {entry.exercises.map((e) => {
                          const guide = EXERCISE_GUIDES.find((g) => g.id === e.exerciseId);
                          return (
                            <p key={e.exerciseId} className="text-[11px] text-muted">
                              <span className="text-chalk">{guide?.name ?? e.exerciseId}</span> · {e.sets}×{e.reps} · {e.restSeconds}s
                            </p>
                          );
                        })}
                      </div>
                    )}
                    <div className="mt-auto pt-4">
                      {entry.rest ? (
                        <span className="mono-label">No session scheduled</span>
                      ) : (
                        <Link href="/workouts"><Button size="sm" full icon="Dumbbell">Log this session</Button></Link>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
              <Card className="p-5">
                <SectionTitle eyebrow="Program" title={plan.name} subtitle={`${plan.days.length} days · ${plan.goal} · ${EXERCISE_GUIDES.length} guided exercises in the library.`} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href="/workouts?tab=plans"><Button size="sm" variant="ghost" icon="ListTodo">Edit plans</Button></Link>
                  <Link href="/exercises"><Button size="sm" variant="ghost" icon="BookOpen">Form library</Button></Link>
                </div>
              </Card>
            </>
          ) : (
            <Card className="p-10 text-center">
              <Icon name="Calendar" size={28} className="mx-auto text-signal-300" />
              <p className="display mt-3 text-xl text-chalk">No week planned yet</p>
              <p className="mt-2 text-xs text-muted">Choose a program and your days, then build a week you can actually follow.</p>
              <Button className="mt-5" variant="ghost" icon="Calendar" onClick={generate}>Build preview week</Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
