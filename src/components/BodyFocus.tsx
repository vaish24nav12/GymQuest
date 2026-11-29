"use client";

import { useMemo, useState } from "react";
import { Card } from "./ui";
import { FOLLOW_SESSIONS } from "@/lib/sessions";
import { MUSCLE_GROUPS, type MuscleGroup } from "@/lib/workouts";
import { cn } from "@/lib/utils";

type FocusKey = "All" | MuscleGroup;
type View = "front" | "back";

const FRONT_GROUPS: MuscleGroup[] = ["Chest", "Shoulders", "Arms", "Core", "Legs"];
const BACK_GROUPS: MuscleGroup[] = ["Back", "Shoulders", "Arms", "Core", "Legs"];

/**
 * An anatomical plate from Wikimedia Commons (OpenStax / Tomáš Kebert,
 * CC BY-SA 4.0) rather than a hand-drawn stand-in. The two views stay visible
 * together; labels act as the filter, and the plate itself is decorative.
 */
export function BodyFocus({
  value,
  onChange,
}: {
  value: FocusKey;
  onChange: (next: FocusKey) => void;
}) {
  const [view, setView] = useState<View>("front");
  const active = value === "All" ? null : value;
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const group of MUSCLE_GROUPS) {
      map.set(group, FOLLOW_SESSIONS.filter((session) => session.focusKeys.includes(group)).length);
    }
    map.set("All", FOLLOW_SESSIONS.length);
    return map;
  }, []);

  const select = (next: FocusKey) => {
    if (next === "Back") setView("back");
    else if (next !== "All" && FRONT_GROUPS.includes(next)) setView("front");
    onChange(next);
  };

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-code">Body focus</p>
          <h2 className="mt-1 display text-2xl leading-tight text-chalk">Choose an area</h2>
        </div>
        <div className="flex border border-line" role="group" aria-label="Anatomical view">
          {(["front", "back"] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setView(side)}
              aria-pressed={view === side}
              className={cn(
                "mono-label min-h-9 px-2.5 text-[9px] transition-colors",
                view === side ? "bg-signal text-on-signal" : "text-muted hover:text-chalk",
              )}
            >
              {side}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
          <div className="w-full max-w-[190px] shrink-0 self-center sm:self-start">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/anatomy-muscles.svg"
                alt="Anatomical chart of the major muscle groups, front and back views"
                className="anatomy-plate block w-full"
              />
              <button
                type="button"
                aria-label="Front view selected"
                aria-pressed={view === "front"}
                onClick={() => setView("front")}
                className="absolute inset-y-0 left-0 w-1/2 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
              />
              <button
                type="button"
                aria-label="Back view selected"
                aria-pressed={view === "back"}
                onClick={() => setView("back")}
                className="absolute inset-y-0 right-0 w-1/2 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
              />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-line pt-2">
              {(["front", "back"] as const).map((side) => (
                <span
                  key={side}
                  className={cn(
                    "mono-label text-center text-[9px]",
                    view === side ? "text-signal-300" : "text-dim",
                  )}
                >
                  {side}
                </span>
              ))}
            </div>
          </div>

          <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-3" role="group" aria-label="Filter sessions by body focus">
            {(["All", ...MUSCLE_GROUPS] as FocusKey[]).map((group) => {
              const selected = value === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => select(group)}
                  aria-pressed={selected}
                  className={cn(
                    "flex min-h-11 items-center justify-between gap-1 border px-2.5 text-left transition-colors",
                    selected ? "border-signal/50 bg-signal-500/10 text-signal-300" : "border-line text-muted hover:border-line-strong hover:text-chalk",
                  )}
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em]">{group}</span>
                  <span className={cn("font-mono text-[9px]", selected ? "text-signal-300" : "text-dim")}>{counts.get(group) ?? 0}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mono-label mt-4 border-t border-line pt-3">
          {active ? `${active.toUpperCase()} · ${active === "Full body" ? "ALL REGIONS" : "REGION LIT"}` : "ALL SESSIONS · TAP A LABEL"}
        </p>
        <p className="mt-2 text-[9px] text-dim">
          Anatomy plate: OpenStax, Tomáš Kebert &amp; umimeto.org ·{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Muscles_front_and_back.svg" target="_blank" rel="noreferrer" className="underline hover:text-chalk">CC BY-SA 4.0</a>
        </p>
      </div>
    </Card>
  );
}
