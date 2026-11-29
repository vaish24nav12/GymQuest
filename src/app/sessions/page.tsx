"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, SectionTitle } from "@/components/ui";
import { BodyFocus } from "@/components/BodyFocus";
import {
  FOLLOW_SESSIONS,
  VIDEO_ATTRIBUTION,
  recommendedSessions,
  sessionOfTheDay,
  sessionTotalSets,
  sessionsForFocus,
  type FollowSession,
} from "@/lib/sessions";
import { useGymStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { MuscleGroup } from "@/lib/workouts";

const DAY_MS = 86_400_000;

export default function SessionsPage() {
  const [focus, setFocus] = useState<"All" | MuscleGroup>("All");
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const training = useGymStore((s) => s.trainingProfile);

  const sets = useMemo(() => workoutSessions.flatMap((session) => session.sets), [workoutSessions]);
  const setsThisWeek = useMemo(
    () => sets.filter((set) => Date.now() - new Date(set.completedAt).getTime() < 7 * DAY_MS).length,
    [sets],
  );
  const goal = Math.max(6, training.daysPerWeek * 3);
  const remaining = Math.max(0, goal - setsThisWeek);
  const pct = Math.min(1, setsThisWeek / goal);
  const circumference = 2 * Math.PI * 42;

  const week = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (6 - index));
      const key = day.toDateString();
      return {
        key,
        label: day.toLocaleDateString("en", { weekday: "narrow" }),
        full: day.toLocaleDateString("en", { weekday: "long" }),
        count: sets.filter((set) => new Date(set.completedAt).toDateString() === key).length,
      };
    });
  }, [sets]);

  const today = sessionOfTheDay();
  const recommended = recommendedSessions(training.goal, 3);
  const visible = sessionsForFocus(focus);

  return (
    <div className="space-y-7">
      {/* Today's session: one clear action, with the work behind it. */}
      <section className="relative overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={today.exercises[0].poster}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[center_28%] opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/90 to-bg/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-bg/15" />
        <div className="relative p-5 sm:p-8">
          <p className="section-code flex items-center gap-2">
            <span className="h-1.5 w-1.5 bg-signal" aria-hidden="true" />
            Today&apos;s session
          </p>
          <h1 className="mt-2 max-w-xl display text-4xl leading-[0.95] text-chalk sm:text-6xl">
            {today.title}
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">{today.description}</p>
          <div className="mono-label mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>{today.minutes} MIN</span>
            <span className="h-3 w-px bg-line-strong" aria-hidden="true" />
            <span>{today.level}</span>
            <span className="h-3 w-px bg-line-strong" aria-hidden="true" />
            <span>{sessionTotalSets(today)} SETS</span>
            <span className="h-3 w-px bg-line-strong" aria-hidden="true" />
            <span>{today.kcal} KCAL</span>
          </div>
          <div className="mt-5 flex max-w-sm flex-col gap-2 sm:flex-row">
            <Link href={`/session/${today.id}`} className="block sm:flex-1">
              <Button full size="lg" icon="Play">Start session</Button>
            </Link>
            <Button
              size="lg"
              variant="ghost"
              icon="ChevronDown"
              className="sm:w-auto"
              onClick={() => document.getElementById("all-sessions")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              Browse all
            </Button>
          </div>
        </div>
      </section>

      {/* Weekly target, read as a gauge rather than a chart. */}
      <Card className="p-5">
        <div className="flex items-center gap-4 sm:gap-7">
          <div className="relative h-[74px] w-[74px] shrink-0 sm:h-24 sm:w-24">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-line-strong)" strokeWidth="5" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="var(--color-signal)"
                strokeWidth="5"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - pct)}
                className="transition-[stroke-dashoffset] duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-sans text-2xl font-semibold leading-none tabular-nums text-chalk data-num sm:text-3xl">{setsThisWeek}</span>
              <span className="mono-label mt-1 text-[8px] sm:text-[9px]">OF {goal}</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="section-code">This week</p>
            <h2 className="mt-1 display text-2xl text-chalk">Weekly goal</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {remaining === 0
                ? "Target hit. Everything else this week is a bonus."
                : `${remaining} ${remaining === 1 ? "set" : "sets"} to hit your target. Any session counts.`}
            </p>
          </div>
          <div className="hidden shrink-0 border-l border-line pl-6 sm:block">
            <p className="mono-label">Goal</p>
            <p className="display mt-1 text-lg capitalize text-chalk">{training.goal}</p>
            <p className="mono-label mt-3">Split</p>
            <p className="display mt-1 text-lg text-chalk">{training.daysPerWeek} days</p>
          </div>
        </div>
        <div className="mt-5 flex items-end justify-between gap-2 border-t border-line pt-4" role="list" aria-label="Sets logged over the last seven days">
          {week.map((day) => (
            <div key={day.key} className="flex flex-1 flex-col items-center gap-1.5" role="listitem" title={`${day.full}: ${day.count} sets`}>
              <span className={cn("h-2.5 w-full border-t-2", day.count > 0 ? "border-signal bg-signal/25" : "border-line bg-surface-2/60")} aria-hidden="true" />
              <span className={cn("font-mono text-[9px] uppercase", day.count > 0 ? "text-chalk" : "text-dim")}>{day.label}</span>
            </div>
          ))}
        </div>
      </Card>

      <BodyFocus value={focus} onChange={setFocus} />

      {/* Explore is the hub for discovery: the library, focus routines, plans and challenges. */}
      <section aria-labelledby="discover-heading">
        <div className="section-head">
          <div>
            <p className="section-code">Discover</p>
            <h2 id="discover-heading" className="display mt-1 text-[26px] leading-tight text-chalk">More ways in</h2>
          </div>
        </div>
        <div className="ruled-grid mt-4 grid-cols-2 sm:grid-cols-4">
          {[
            { href: "/exercises", icon: "Search", title: "Exercise library", note: "2,208 lifts" },
            { href: "/routines/chest", icon: "ListTodo", title: "Focus routines", note: "By muscle group" },
            { href: "/coach", icon: "Calendar", title: "Training planner", note: "Build a week" },
            { href: "/quests", icon: "Target", title: "Challenges", note: "Optional layer" },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="group bg-surface p-4 transition-colors hover:bg-surface-2">
              <Icon name={item.icon} size={17} className="text-signal-300" />
              <p className="mt-3 text-sm font-semibold text-chalk">{item.title}</p>
              <p className="mono-label mt-1">{item.note}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-[11px] text-signal-300">
                Open <Icon name="ChevronRight" size={11} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {focus === "All" && (
        <section>
          <SectionTitle
            eyebrow="For you"
            title="Recommended sessions"
            subtitle={`Matched to your ${training.goal} goal and ${training.equipment === "none" ? "bodyweight" : training.equipment} setup.`}
            action={<Link href="#all-sessions" className="inline-flex items-center gap-1 text-[11px] text-chalk">All {FOLLOW_SESSIONS.length} <Icon name="ChevronRight" size={12} /></Link>}
          />
          <div className="motion-stagger grid-12">
            {recommended.map((session) => <SessionCard key={session.id} session={session} featured />)}
          </div>
        </section>
      )}

      <section id="all-sessions" className="scroll-mt-20">
        <SectionTitle
          eyebrow={focus === "All" ? "Library" : "Filtered"}
          title={focus === "All" ? "All sessions" : `${focus} sessions`}
          subtitle={focus === "All" ? "Every session has a full-screen player and logs itself when you finish." : `${visible.length} ${visible.length === 1 ? "session" : "sessions"} match this focus.`}
          action={focus !== "All" ? <Button size="sm" variant="ghost" icon="X" onClick={() => setFocus("All")}>Clear filter</Button> : undefined}
        />
        {visible.length === 0 ? (
          <Card className="p-6">
            <p className="text-sm text-chalk">No sessions for that area yet.</p>
            <p className="mt-1 text-xs text-muted">Clear the filter and pick another focus.</p>
            <Button className="mt-4" size="sm" variant="ghost" onClick={() => setFocus("All")}>Show all sessions</Button>
          </Card>
        ) : (
          <div className="motion-stagger grid-12">
            {visible.map((session) => <SessionCard key={session.id} session={session} />)}
          </div>
        )}
      </section>

      <Card className="p-5">
        <SectionTitle eyebrow="Sources" title="Real exercise demos" subtitle="Video clips are openly licensed and credited." />
        <p className="text-xs leading-relaxed text-muted">
          {VIDEO_ATTRIBUTION.author} · {VIDEO_ATTRIBUTION.license} ·{" "}
          <a href={VIDEO_ATTRIBUTION.url} target="_blank" rel="noreferrer" className="text-signal-300 hover:underline">
            {VIDEO_ATTRIBUTION.source}
          </a>
          . Clips converted to MP4 for playback. The credit stays visible in every player.
        </p>
      </Card>
    </div>
  );
}

function SessionCard({ session, featured }: { session: FollowSession; featured?: boolean }) {
  return (
    <Link
      href={`/session/${session.id}`}
      className="group col-span-full block border border-line bg-surface transition-colors hover:border-line-strong focus-visible:border-signal sm:col-span-6 xl:col-span-4"
    >
      <div className={cn("relative overflow-hidden border-b border-line bg-surface-2", featured ? "aspect-[16/10]" : "aspect-[4/3]")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={session.exercises[0].poster}
          alt={`${session.exercises[0].name} demonstration`}
          className="h-full w-full object-cover opacity-70 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-bg/95 via-bg/10 to-bg/35" />
        <span className="absolute left-3 top-3"><Badge tone={session.accent}>{session.level}</Badge></span>
        <span className="absolute right-3 top-3 border border-line bg-surface/90 px-2 py-1 mono-label text-chalk">
          {session.minutes} min
        </span>
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-12 w-12 items-center justify-center border-2 border-signal bg-signal text-on-signal transition-transform duration-200 ease-out group-hover:scale-110">
            <Icon name="Play" size={20} />
          </span>
        </span>
        <p className="absolute inset-x-3 bottom-3 mono-label text-chalk">
          {session.focus}
        </p>
      </div>
      <div className="p-4">
        <h3 className="display text-xl leading-tight text-chalk">{session.title}</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted">{session.subtitle}</p>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
          <span className="mono-label">{session.exercises.length} exercises · {session.kcal} kcal</span>
          <span className="mono-label flex items-center gap-1 text-chalk"><Icon name="Dumbbell" size={11} /> {session.equipment}</span>
        </div>
      </div>
    </Link>
  );
}
