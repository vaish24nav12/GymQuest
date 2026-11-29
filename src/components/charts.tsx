"use client";

import { useEffect, useRef, useState } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Icon } from "./Icon";
import { Button, Card, Modal, SectionTitle } from "./ui";
import { cn, formatDuration } from "@/lib/utils";
import { lastNDays, weeklyActivity } from "@/lib/game";
import { useGymStore } from "@/lib/store";
import type { ActivityType } from "@/lib/types";

const tooltipStyle = {
  background: "var(--color-surface)",
  border: "1px solid var(--color-line)",
  borderRadius: 4,
  color: "var(--color-chalk)",
  fontSize: 12,
};

export function WeeklyActivityChart() {
  const sessions = useGymStore((s) => s.sessions);
  const data = weeklyActivity(sessions);
  return (
    <Card className="p-5">
      <SectionTitle eyebrow="Movement" title="Weekly activity" subtitle="Time spent on meaningful movement and learning. No volume targets." />
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-line)" }} />
            <Bar dataKey="minutes" name="Minutes" radius={[6, 6, 0, 0]} isAnimationActive={false}>
              {data.map((_, i) => (
                <Cell key={i} fill={i === data.length - 1 ? "var(--color-signal)" : "var(--color-line-strong)"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function XPHistoryChart() {
  const transactions = useGymStore((s) => s.transactions);
  const days = lastNDays(14);
  const data = days.map((key) => ({
    date: key.slice(5),
    xp: transactions.filter((t) => t.dateKey === key).reduce((sum, t) => sum + t.amount, 0),
  }));
  let running = 0;
  const cumulative = data.map((d) => ({ ...d, total: (running += d.xp) }));
  return (
    <Card className="p-5">
      <SectionTitle eyebrow="Journey" title="XP history" subtitle="A record of learning, movement and recovery — never a score of your body." />
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={cumulative} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: "var(--color-muted)", fontSize: 10 }} axisLine={false} tickLine={false} interval={2} />
            <YAxis tick={{ fill: "var(--color-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area type="monotone" dataKey="total" name="Total XP" stroke="var(--color-signal)" strokeWidth={2} fill="color-mix(in srgb, var(--color-signal) 14%, transparent)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

// Green marks the primary category, warm greys carry the rest. Categories
// stay distinguishable by luminance, so the chart survives grayscale and
// colour-blind viewing on warm paper. No rainbow accents.
const palette: Record<string, string> = {
  walk: "var(--color-signal)", mobility: "var(--color-muted)", "strength-learning": "var(--color-chalk)",
  "cardio-learning": "var(--color-signal-600)", flexibility: "var(--color-line-strong)", balance: "var(--color-dim)",
  recovery: "var(--color-signal-800)", wellness: "var(--color-steel-500)", learning: "var(--color-muted)",
};

export function ActivityDistribution() {
  const sessions = useGymStore((s) => s.sessions);
  const counts = sessions.reduce<Record<string, number>>((acc, s) => {
    acc[s.type] = (acc[s.type] ?? 0) + 1;
    return acc;
  }, {});
  const data = Object.entries(counts).map(([name, value]) => ({ name, value, fill: palette[name] ?? "var(--color-muted)" }));
  return (
    <Card className="p-5">
      <SectionTitle eyebrow="Variety" title="Activity categories" subtitle="A balanced mix of movement, learning and recovery." />
      {data.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted">Record an activity to see your mix.</p>
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="h-48 w-48 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3} stroke="none" isAnimationActive={false}>
                  {data.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid flex-1 gap-2 text-xs">
            {data.map((entry) => (
              <div key={entry.name} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-sm" style={{ background: entry.fill }} />
                <span className="flex-1 capitalize text-muted">{entry.name.replace("-", " ")}</span>
                <span className="font-semibold text-ink">{entry.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

export function ConsistencyCalendar({ days = 35 }: { days?: number }) {
  const sessions = useGymStore((s) => s.sessions);
  const quests = useGymStore((s) => s.userQuests);
  const restDates = useGymStore((s) => s.restDates);
  const keys = lastNDays(days);
  const active = new Set(sessions.map((s) => s.startedAt.slice(0, 10)));
  const questDays = new Set(quests.filter((q) => q.state === "completed" && q.completedAt).map((q) => q.completedAt!.slice(0, 10)));
  const rest = new Set(restDates);
  return (
    <Card className="p-5">
      <SectionTitle eyebrow="Consistency" title="Your rhythm" subtitle="Movement, learning and rest all count. Missed days are never penalised." />
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {keys.map((key) => {
          const isRest = rest.has(key);
          const isActive = active.has(key) || questDays.has(key);
          return (
            <div
              key={key}
              title={`${key}${isRest ? " · rest day" : isActive ? " · active" : " · open day"}`}
              className={cn(
                "aspect-square rounded-sm border text-center text-[9px] leading-none",
                isActive
                  ? "border-signal bg-signal text-on-signal"
                  : isRest
                    ? "border-signal-200 bg-signal-50 text-signal-300"
                    : "border-line bg-surface-2 text-dim",
              )}
            >
              {Number(key.slice(-2))}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-signal" /> Active</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-signal-200" /> Rest</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-surface-3" /> Open</span>
      </div>
    </Card>
  );
}

const ACTIVITY_OPTIONS: { id: ActivityType; label: string; icon: string }[] = [
  { id: "walk", label: "Walking", icon: "Footprints" },
  { id: "mobility", label: "Mobility", icon: "Waves" },
  { id: "strength-learning", label: "Strength learning", icon: "Dumbbell" },
  { id: "cardio-learning", label: "Cardio learning", icon: "Activity" },
  { id: "flexibility", label: "Flexibility", icon: "Sparkles" },
  { id: "balance", label: "Balance", icon: "Leaf" },
  { id: "recovery", label: "Recovery", icon: "Moon" },
  { id: "wellness", label: "Wellness", icon: "Heart" },
  { id: "learning", label: "Learning", icon: "BookOpen" },
];

export function ActivityTimer({ onDone }: { onDone?: () => void }) {
  const recordActivity = useGymStore((s) => s.recordActivity);
  const [type, setType] = useState<ActivityType>("walk");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef<number | null>(null);
  const [manual, setManual] = useState(false);
  const [manualMinutes, setManualMinutes] = useState(10);
  const [finished, setFinished] = useState<{ seconds: number; label: string } | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (startedAt.current) setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  const start = () => {
    startedAt.current = Date.now() - elapsed * 1000;
    setRunning(true);
  };
  const pause = () => setRunning(false);
  const finish = () => {
    setRunning(false);
    const label = ACTIVITY_OPTIONS.find((a) => a.id === type)?.label ?? "Activity";
    if (elapsed >= 1) {
      recordActivity(type, label, elapsed);
      setFinished({ seconds: elapsed, label });
    }
    setElapsed(0);
    startedAt.current = null;
    onDone?.();
  };

  return (
    <>
    <Card className="p-5">
      <SectionTitle eyebrow="Session" title="Activity timer" subtitle="Start, pause and record. Every minute is optional — rest is a valid choice." />
      <div className="flex flex-wrap gap-2">
        {ACTIVITY_OPTIONS.map((option) => (
          <button
            key={option.id}
            onClick={() => setType(option.id)}
            className={cn(
              "flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-[11px] transition-colors",
              type === option.id ? "border-signal bg-signal text-on-signal" : "border-line bg-surface-2 text-muted hover:text-ink",
            )}
          >
            <Icon name={option.icon} size={13} /> {option.label}
          </button>
        ))}
      </div>
      <div className="my-6 text-center">
        <p className="font-sans text-5xl font-semibold tabular-nums tracking-tight text-ink sm:text-6xl">{formatDuration(elapsed)}</p>
        <p className="mt-2 text-xs text-muted">{running ? "Session in progress" : elapsed > 0 ? "Paused" : "Ready when you are"}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {!running ? (
          <Button icon="Play" onClick={start}>{elapsed > 0 ? "Resume" : "Start"}</Button>
        ) : (
          <Button icon="Pause" variant="ghost" onClick={pause}>Pause</Button>
        )}
        <Button icon="Square" variant="ghost" onClick={finish} disabled={elapsed === 0}>Finish &amp; record</Button>
        <Button variant="subtle" onClick={() => setManual((v) => !v)}>{manual ? "Hide manual entry" : "Record manually"}</Button>
      </div>
      {manual && (
        <div className="mt-5 flex items-end gap-2 border-t border-line pt-4">
          <label className="flex-1">
            <span className="mb-1.5 block text-[11px] text-muted">Minutes</span>
            <input
              type="number"
              min={1}
              max={180}
              value={manualMinutes}
              onChange={(e) => setManualMinutes(Math.max(1, Math.min(180, Number(e.target.value))))}
              className="input-field"
            />
          </label>
          <Button
            onClick={() => {
              const label = ACTIVITY_OPTIONS.find((a) => a.id === type)?.label ?? "Activity";
              recordActivity(type, label, manualMinutes * 60);
              setFinished({ seconds: manualMinutes * 60, label });
              onDone?.();
            }}
          >
            Save
          </Button>
        </div>
      )}
    </Card>
    <Modal open={Boolean(finished)} onClose={() => setFinished(null)} title="Session logged" size="sm">
      {finished && (
        <div>
          <div className="flex h-12 w-12 items-center justify-center border border-signal bg-signal-50 text-signal-300">
            <Icon name="Check" size={22} />
          </div>
          <p className="display mt-4 text-2xl text-chalk">That counts.</p>
          <p className="mt-2 text-sm text-muted">
            {finished.label} · {formatDuration(finished.seconds)} recorded. XP added within the daily cap.
          </p>
          <p className="mt-3 text-xs text-muted">Close the loop, then recover. Both are part of the work.</p>
          <Button full className="mt-5" onClick={() => setFinished(null)}>Done</Button>
        </div>
      )}
    </Modal>
    </>
  );
}
