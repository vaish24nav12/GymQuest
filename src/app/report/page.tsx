"use client";

import { useMemo, useState } from "react";
import { Badge, Button, Card, SectionTitle, Toggle } from "@/components/ui";
import { ActivityCalendar } from "@/components/ActivityCalendar";
import { useGymStore } from "@/lib/store";
import { activeDayKeys, bmiCategory, computeBmi, computeReportSummary, personalBests, type CompletedSession } from "@/lib/report";
import { displayWeight, kgToLbs, lbsToKg, type Unit } from "@/lib/settings";

export default function ReportPage() {
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const activitySessions = useGymStore((s) => s.sessions);
  const workoutSettings = useGymStore((s) => s.workoutSettings);
  const bodyMetrics = useGymStore((s) => s.bodyMetrics);
  const weightLogs = useGymStore((s) => s.weightLogs);
  const updateBodyMetrics = useGymStore((s) => s.updateBodyMetrics);
  const addWeightLog = useGymStore((s) => s.addWeightLog);
  const removeWeightLog = useGymStore((s) => s.removeWeightLog);
  const units: Unit = workoutSettings.units;

  const [weightInput, setWeightInput] = useState("");
  const [heightInput, setHeightInput] = useState(String(Math.round(bodyMetrics.heightCm)));

  const sessions: CompletedSession[] = useMemo(() => [
    ...activitySessions.map((s): CompletedSession => ({ id: s.id, startedAt: s.startedAt, endedAt: s.endedAt, durationSeconds: s.durationSeconds, status: "completed" })),
    ...workoutSessions.map((s): CompletedSession => ({ id: s.id, startedAt: s.startedAt, endedAt: s.endedAt, status: "completed", sets: s.sets })),
  ], [activitySessions, workoutSessions]);

  const summary = useMemo(() => computeReportSummary(sessions, bodyMetrics.weightKg), [sessions, bodyMetrics.weightKg]);
  const bests = useMemo(() => personalBests(sessions), [sessions]);
  const activeDays = useMemo(() => activeDayKeys(sessions).size, [sessions]);

  const latestWeightKg = weightLogs.length ? weightLogs[weightLogs.length - 1].weightKg : bodyMetrics.weightKg;
  const bmi = computeBmi(latestWeightKg, bodyMetrics.heightCm);
  const trend = weightLogs.length ? weightLogs : [{ id: "current", date: new Date().toISOString(), weightKg: latestWeightKg, unit: units }];

  const logWeight = () => {
    const parsed = Number(weightInput);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const kg = units === "lbs" ? lbsToKg(parsed) : parsed;
    addWeightLog(kg, units);
    updateBodyMetrics({ weightKg: kg });
    setWeightInput("");
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="section-code">Report</p>
        <h1 className="mt-1 display text-3xl text-ink">Report</h1>
        <p className="mt-2 text-sm text-muted">Completed-session totals. Body metrics are strictly opt-in.</p>
      </div>

      {/* Four ruled KPI cells — one measured surface, tabular numbers. */}
      <div className="ruled-grid grid-cols-2 sm:grid-cols-4">
        {[
          { label: "Total Workouts", value: summary.totalWorkouts, hint: "Completed sessions", accent: false },
          { label: "Estimated Kcal", value: summary.estimatedKcal, hint: "duration × moderate MET", accent: true },
          { label: "Total Active Minutes", value: summary.totalActiveMinutes, hint: "Time in motion", accent: false },
          { label: "Active Days", value: activeDays, hint: "Days with a session", accent: false },
        ].map((item) => (
          <div key={item.label} className="bg-surface p-4">
            <p className="mono-label">{item.label}</p>
            <p className={`mt-2 font-sans text-3xl font-semibold tabular-nums ${item.accent ? "text-signal-300" : "text-chalk"}`}>{item.value}</p>
            <p className="mt-1 text-[10px] text-dim">{item.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-12 lg:gap-6">
        <div className="col-span-full lg:col-span-4">
          <ActivityCalendar sessions={sessions} />
        </div>

        <Card className="col-span-full p-5 lg:col-span-8">
          <SectionTitle eyebrow="Personal bests" title="Personal bests" subtitle="Highlighted from completed sessions." />
          {bests.length === 0 ? <p className="text-sm text-muted">Complete sessions to surface personal bests.</p> : (
            <ul className="divide-y divide-line">
              {bests.map((b, i) => <li key={i} className="flex items-center justify-between bg-surface-2 p-3"><span className="text-sm text-chalk">{b.exerciseName}</span><span className="font-mono text-xs text-signal-300">{b.metric}: {b.value}</span></li>)}
            </ul>
          )}
        </Card>

        {/* Opt-in Body Metrics */}
        <Card className="col-span-full space-y-4 p-5">
          <div className="section-head">
            <div>
              <p className="section-code">Body metrics</p>
              <h2 className="mt-1 display text-2xl text-chalk">Weight Tracker &amp; BMI</h2>
              <p className="mt-1 text-xs text-muted">No forced body metrics — hidden until you opt in.</p>
            </div>
            <Badge tone={bodyMetrics.enabled ? "mint" : "neutral"}>{bodyMetrics.enabled ? "On" : "Off"}</Badge>
          </div>
          <Toggle label="Enable Body Metrics" description="Track weight, height, BMI and a weight trend line." checked={bodyMetrics.enabled} onChange={(enabled) => updateBodyMetrics({ enabled })} />

          {bodyMetrics.enabled ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-3">
                <div className="bg-surface-2 p-3"><p className="mono-label">Weight</p><p className="mt-1 font-sans text-2xl font-semibold tabular-nums text-chalk">{displayWeight(latestWeightKg, units)} {units}</p></div>
                <div className="bg-surface-2 p-3"><p className="mono-label">BMI</p><p className="mt-1 font-sans text-2xl font-semibold tabular-nums text-chalk">{bmi ? bmi.toFixed(1) : "—"}</p>{bmi ? <p className="mono-label">{bmiCategory(bmi)}</p> : null}</div>
                <div className="bg-surface-2 p-3"><p className="mono-label">Height</p><p className="mt-1 font-sans text-2xl font-semibold tabular-nums text-chalk">{Math.round(bodyMetrics.heightCm)} cm</p></div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="text-xs text-muted">Height (cm)<input aria-label="Height cm" type="number" value={heightInput} onChange={(e) => setHeightInput(e.target.value)} onBlur={() => { const h = Number(heightInput); if (h > 0) updateBodyMetrics({ heightCm: h }); }} className="input-field mt-1" /></label>
                <label className="text-xs text-muted">Log weight ({units})<input aria-label={`Log weight ${units}`} type="number" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} placeholder={units === "lbs" ? "e.g. 155" : "e.g. 70"} className="input-field mt-1" /></label>
                <div className="flex items-end"><Button full icon="Plus" onClick={logWeight}>Log Weight</Button></div>
              </div>

              <WeightTrendSvg logs={trend} units={units} />

              {weightLogs.length ? (
                <ul className="max-h-40 divide-y divide-line overflow-auto border border-line">{weightLogs.slice().reverse().map((log) => (
                  <li key={log.id} className="flex items-center justify-between bg-surface-2 p-2 text-xs"><span className="text-muted">{new Date(log.date).toLocaleDateString()}</span><span className="font-sans font-semibold tabular-nums text-chalk">{displayWeight(log.weightKg, units)} {units}</span><button type="button" className="text-muted hover:text-ember" aria-label="Remove weight entry" onClick={() => removeWeightLog(log.id)}>✕</button></li>
                ))}</ul>
              ) : <p className="text-xs text-muted">No weight entries yet.</p>}
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}

/** Clean light-themed SVG weight trend line. */
function WeightTrendSvg({ logs, units }: { logs: Array<{ id: string; date: string; weightKg: number }>; units: Unit }) {
  const points = logs.map((log) => (units === "lbs" ? kgToLbs(log.weightKg) : log.weightKg));
  const W = 320, H = 120, pad = 8;
  const min = Math.min(...points, 0), max = Math.max(...points, 1);
  const span = Math.max(0.1, max - min);
  const coords = points.map((value, i) => {
    const x = pad + (i / Math.max(1, points.length - 1)) * (W - pad * 2);
    const y = H - pad - ((value - min) / span) * (H - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg role="img" aria-label="Weight trend line" viewBox={`0 0 ${W} ${H}`} className="w-full border border-line bg-surface">
      <rect width={W} height={H} fill="#FFFFFF" />
      <polyline points={coords.join(" ")} fill="none" stroke="#0E5C4B" strokeWidth="2" />
      {coords.map((c, i) => { const [x, y] = c.split(",").map(Number); return <circle key={i} cx={x} cy={y} r="2.5" fill="#0E5C4B" />; })}
    </svg>
  );
}
