"use client";

import { useMemo } from "react";
import { useGymStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const DAY_MS = 86_400_000;

/** Reference: "Weekly Goal" with day-by-day indicators. */
export function WeeklyGoal() {
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const training = useGymStore((s) => s.trainingProfile);
  const sets = useMemo(() => workoutSessions.flatMap((s) => s.sets), [workoutSessions]);
  const setsThisWeek = sets.filter((set) => Date.now() - new Date(set.completedAt).getTime() < 7 * DAY_MS).length;
  const goal = Math.max(6, training.daysPerWeek * 3);
  const pct = Math.min(100, Math.round((setsThisWeek / goal) * 100));

  const week = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - index));
      const key = day.toDateString();
      return { key, label: day.toLocaleDateString("en", { weekday: "narrow" }), count: sets.filter((set) => new Date(set.completedAt).toDateString() === key).length };
    });
  }, [sets]);

  return (
    <section className="border-y border-line py-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="section-code">Weekly Goal</p>
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted">{setsThisWeek}/{goal}</span>
      </div>
      <p className="mt-2 font-sans text-4xl font-semibold leading-none tabular-nums text-chalk">
        {pct}<span className="ml-0.5 text-xl text-signal-300">%</span>
      </p>
      <div className="ruled-grid mt-4 grid-cols-7" aria-label="Day-by-day weekly indicators">
        {week.map((day) => (
          <div key={day.key} className="flex flex-col items-center gap-2 bg-surface px-1 py-2.5" title={`${day.label}: ${day.count}`}>
            <span className={cn("h-2.5 w-full border", day.count > 0 ? "border-signal bg-signal" : "border-line bg-surface-2")} />
            <span className={cn("font-mono text-[9px] uppercase", day.count > 0 ? "text-chalk" : "text-dim")}>{day.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
