"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "./Icon";
import { EXERCISE_GUIDES } from "@/lib/workouts";
import { filterExercises } from "@/lib/exercise-browser";
import { useGymStore } from "@/lib/store";
import type { ExerciseGuide } from "@/lib/workouts";

const BY_ID = new Map(EXERCISE_GUIDES.map((guide) => [guide.id, guide]));
const BUILT_IN = EXERCISE_GUIDES.slice(0, 8);

/**
 * Searchable exercise selector. The catalogue holds 2,208 entries, so we never
 * render the full list — recent, saved and built-in guides seed the list and
 * search narrows the rest.
 */
export function ExercisePicker({
  value,
  onChange,
  label = "Exercise",
}: {
  value: string;
  onChange: (guide: ExerciseGuide) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const savedIds = useGymStore((s) => s.savedExerciseIds);
  const selected = BY_ID.get(value) ?? BUILT_IN[0];

  const recent = useMemo(() => {
    const ids: string[] = [];
    for (let i = workoutSessions.length - 1; i >= 0 && ids.length < 6; i -= 1) {
      for (const set of workoutSessions[i].sets) {
        if (!ids.includes(set.exerciseId)) ids.push(set.exerciseId);
        if (ids.length >= 6) break;
      }
    }
    return ids;
  }, [workoutSessions]);

  const results = useMemo(() => {
    if (query.trim()) return filterExercises(EXERCISE_GUIDES, { search: query }).slice(0, 12);
    const seeds = [...recent, ...savedIds, ...BUILT_IN.map((g) => g.id)];
    const unique: ExerciseGuide[] = [];
    for (const id of seeds) {
      const guide = BY_ID.get(id);
      if (guide && !unique.some((entry) => entry.id === guide.id)) unique.push(guide);
      if (unique.length >= 10) break;
    }
    return unique;
  }, [query, recent, savedIds]);

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="mono-label">{label}</span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mono-label inline-flex items-center gap-1 text-signal-300 hover:underline"
        >
          {open ? "Close" : "Change"}
          <Icon name={open ? "ChevronDown" : "Search"} size={12} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mt-2 flex w-full items-center gap-3 border border-line bg-surface px-3 py-3 text-left transition-colors hover:border-line-strong"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center bg-signal-50 text-signal-300">
          <Icon name="Dumbbell" size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-chalk">{selected.name}</span>
          <span className="mono-label mt-0.5 block truncate">{selected.muscles.join(" · ")} · {selected.equipment}</span>
        </span>
        <Icon name="ChevronDown" size={15} className="shrink-0 text-muted" />
      </button>

      {open && (
        <div className="mt-2 border border-line bg-surface p-3">
          <label className="relative block">
            <span className="sr-only">Search all exercises</span>
            <Icon name="Search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              className="input-field min-h-11 pl-9"
              placeholder="Search 2,208 exercises…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <p className="mono-label mt-2">{query.trim() ? `${results.length} matches` : "Recent, saved and starter lifts"}</p>
          <ul className="mt-2 max-h-72 divide-y divide-line overflow-y-auto" role="listbox" aria-label="Exercises">
            {results.length === 0 && <li className="py-6 text-center text-xs text-muted">No match. Try a muscle or equipment name.</li>}
            {results.map((guide) => (
              <li key={guide.id} role="option" aria-selected={guide.id === value}>
                <button
                  type="button"
                  onClick={() => { onChange(guide); setOpen(false); setQuery(""); }}
                  className="flex w-full items-center gap-3 px-1 py-2.5 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-chalk">{guide.name}</span>
                    <span className="mono-label mt-0.5 block truncate">{guide.muscles.join(" · ")} · {guide.equipment}</span>
                  </span>
                  {guide.id === value && <Icon name="Check" size={15} className="text-signal-300" />}
                </button>
              </li>
            ))}
          </ul>
          <Link href="/exercises" className="mono-label mt-3 inline-flex items-center gap-1 text-signal-300 hover:underline">
            Browse the full library <Icon name="ChevronRight" size={12} />
          </Link>
        </div>
      )}
    </div>
  );
}
