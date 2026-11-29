"use client";

import { useMemo, useState } from "react";
import { activeDayKeys, computeStreakDays, dateKey, monthCalendar, type CompletedSession } from "@/lib/report";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

/** Interactive light Activity Calendar. Highlights active workout streak days. */
export function ActivityCalendar({ sessions }: { sessions: CompletedSession[] }) {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const active = useMemo(() => activeDayKeys(sessions), [sessions]);
  const days = useMemo(() => monthCalendar(cursor.year, cursor.month, active), [cursor, active]);
  const streak = useMemo(() => computeStreakDays(sessions), [sessions]);
  const todayKey = dateKey(new Date());

  const shift = (delta: number) => setCursor((c) => {
    const d = new Date(c.year, c.month + delta, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  return (
    <section aria-label="Activity Calendar" className="panel p-4 sm:p-5">
      <div className="section-head flex-wrap">
        <div>
          <p className="section-code">Activity Calendar</p>
          <p className="mt-1 display text-2xl text-chalk">{MONTHS[cursor.month]} {cursor.year}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="border border-signal px-2 py-1 font-mono text-[10px] uppercase text-signal-300">{streak}-day streak</span>
          <button type="button" aria-label="Previous month" className="min-h-11 min-w-11 border border-line bg-surface text-chalk hover:bg-surface-2" onClick={() => shift(-1)}>‹</button>
          <button type="button" aria-label="Next month" className="min-h-11 min-w-11 border border-line bg-surface text-chalk hover:bg-surface-2" onClick={() => shift(1)}>›</button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1">
        {WEEKDAYS.map((d, i) => <span key={i} className="text-center font-mono text-[9px] uppercase text-muted">{d}</span>)}
        {days.map((day) => (
          <div
            key={day.key}
            aria-label={`${day.key}${day.active ? " active workout day" : ""}`}
            className={[
              "aspect-square border p-0.5 tabular-nums",
              !day.inMonth ? "border-transparent opacity-30" : "border-line",
              day.active ? "border-signal bg-signal text-on-signal" : "",
              day.key === todayKey ? "ring-1 ring-signal" : "",
            ].join(" ")}
          >
            <span className={`block text-[9px] ${day.active ? "text-on-signal" : "text-muted"}`}>{day.date.getDate()}</span>
            {day.active ? <span className="mx-auto mt-0.5 block h-1.5 w-1.5 rounded-full bg-on-signal" aria-hidden="true" /> : null}
          </div>
        ))}
      </div>
      <p className="mono-label mt-3">Signal = completed workout day · ring = today · streak counts consecutive active days.</p>
    </section>
  );
}
