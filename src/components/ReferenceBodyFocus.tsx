"use client";

import { useState } from "react";
import Link from "next/link";
import { Card } from "./ui";
import { BODY_FOCUS_OPTIONS } from "@/lib/reference";
import { cn } from "@/lib/utils";

/** Reference body-focus categories. Existing GymQuest `BodyFocus` remains on /sessions. */
export function ReferenceBodyFocus() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <Card className="p-4 sm:p-5">
      <p className="section-code">Body Focus</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Target muscle groups">
        {BODY_FOCUS_OPTIONS.map((option) => (
          <Link key={option.id} href={`/routines/${option.id}`} onClick={() => setSelected(option.id)} aria-pressed={option.id === selected} className="block">
            <span
              className={cn(
                "block min-h-11 border px-3 py-2 font-mono text-[10px] uppercase tracking-widest transition-colors",
                option.id === selected ? "border-signal/50 bg-signal-500/10 text-signal-300" : "border-line text-muted hover:border-line-strong hover:text-chalk",
              )}
            >
              {option.label}
            </span>
          </Link>
        ))}
      </div>
      <p className="mono-label mt-4 border-t border-line pt-3">{selected ? BODY_FOCUS_OPTIONS.find((o) => o.id === selected)?.label.toUpperCase() : "ALL · TAP A TARGET"}</p>
    </Card>
  );
}
