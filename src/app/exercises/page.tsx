"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, EmptyState, SectionTitle } from "@/components/ui";
import { EXERCISE_GUIDES } from "@/lib/workouts";
import { exerciseFacets, filterExercises, sourceLabel } from "@/lib/exercise-browser";
import { useGymStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 24;

type LiveExercise = { id: string; name: string; category: string; equipment: string[]; description: string };

export default function ExercisesPage() {
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("All");
  const [muscle, setMuscle] = useState("All");
  const [equipment, setEquipment] = useState("All");
  const [category, setCategory] = useState("All");
  const [source, setSource] = useState("All");
  const [sort, setSort] = useState<"name" | "level" | "logged">("name");
  const [savedOnly, setSavedOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [open, setOpen] = useState<string | null>(null);
  const [live, setLive] = useState<LiveExercise[]>([]);
  const [liveLoading, setLiveLoading] = useState(true);

  const saved = useGymStore((s) => s.savedExerciseIds);
  const toggleSaved = useGymStore((s) => s.toggleSavedExercise);
  const workoutSessions = useGymStore((s) => s.workoutSessions);

  useEffect(() => {
    let active = true;
    fetch("/api/exercises/external?limit=8")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (active && data?.exercises) setLive(data.exercises); })
      .catch(() => {})
      .finally(() => { if (active) setLiveLoading(false); });
    return () => { active = false; };
  }, []);

  const facets = useMemo(() => exerciseFacets(EXERCISE_GUIDES), []);
  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const set of workoutSessions.flatMap((s) => s.sets)) {
      map[set.exerciseId] = (map[set.exerciseId] ?? 0) + 1;
    }
    return map;
  }, [workoutSessions]);

  const results = useMemo(
    () => filterExercises(EXERCISE_GUIDES, { search, level, muscle, equipment, category, source, sort, savedOnly, savedIds: saved, counts }),
    [search, level, muscle, equipment, category, source, sort, savedOnly, saved, counts],
  );

  // Any filter change resets paging so the user never lands mid-list.
  useEffect(() => { setLimit(PAGE_SIZE); }, [search, level, muscle, equipment, category, source, sort, savedOnly]);

  const activeFilters = [
    level !== "All" && { label: level, clear: () => setLevel("All") },
    muscle !== "All" && { label: muscle, clear: () => setMuscle("All") },
    equipment !== "All" && { label: equipment, clear: () => setEquipment("All") },
    category !== "All" && { label: category, clear: () => setCategory("All") },
    source !== "All" && { label: source, clear: () => setSource("All") },
    savedOnly && { label: "Saved", clear: () => setSavedOnly(false) },
    search.trim() && { label: `“${search.trim()}”`, clear: () => setSearch("") },
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const clearAll = () => {
    setLevel("All"); setMuscle("All"); setEquipment("All"); setCategory("All");
    setSource("All"); setSavedOnly(false); setSearch("");
  };

  const selectClass = "input-field min-h-11 cursor-pointer appearance-none pr-8";

  return (
    <div className="grid-shell space-y-7 py-6">
      <section className="panel-raised hero-photo frame reveal p-5 sm:p-7">
        <p className="section-code">Form library</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">Exercise library</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          The full approved catalogue — {EXERCISE_GUIDES.length.toLocaleString()} exercises with target muscles, equipment and form instructions. Filter to what you have, then log it straight into a workout.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/workouts"><Button size="sm" icon="Dumbbell">Log workout</Button></Link>
          <Link href="/workouts?tab=progress"><Button size="sm" variant="ghost" icon="TrendingUp">Training data</Button></Link>
        </div>
      </section>

      <section aria-label="Catalogue overview">
        <p className="section-code mb-2">Catalogue</p>
        <div className="ruled-grid grid-cols-2 sm:grid-cols-4">
          {[
            { value: EXERCISE_GUIDES.length.toLocaleString(), label: "Exercises", note: "Approved catalogue" },
            { value: String(facets.muscles.length - 1), label: "Muscle groups", note: "Full body coverage" },
            { value: String(facets.equipment.length - 1), label: "Equipment types", note: "Gym and bodyweight" },
            { value: String(facets.sources.length - 1), label: "Open sources", note: "Attributed datasets" },
          ].map((item) => (
            <div key={item.label} className="bg-surface p-4 sm:p-5">
              <p className="font-sans text-3xl font-semibold tabular-nums leading-none text-chalk">{item.value}</p>
              <p className="mono-label mt-2">{item.label}</p>
              <p className="mt-1 text-[10px] text-dim">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="relative block">
            <span className="sr-only">Search exercises</span>
            <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input-field min-h-11 pl-9 pr-9"
              placeholder="Search 2,200+ exercises…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted hover:text-chalk">
                <Icon name="X" size={15} />
              </button>
            )}
          </label>
          <label className="relative block">
            <span className="sr-only">Sort exercises</span>
            <select className={selectClass} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="name">Sort: name A–Z</option>
              <option value="level">Sort: beginner first</option>
              <option value="logged">Sort: most logged</option>
            </select>
            <Icon name="ChevronDown" size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
          </label>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative block">
            <span className="mono-label mb-1 block">Target muscle</span>
            <select className={selectClass} value={muscle} onChange={(e) => setMuscle(e.target.value)}>
              {facets.muscles.map((v) => <option key={v}>{v}</option>)}
            </select>
            <Icon name="ChevronDown" size={14} className="pointer-events-none absolute right-3 top-[34px] text-muted" />
          </label>
          <label className="relative block">
            <span className="mono-label mb-1 block">Equipment</span>
            <select className={selectClass} value={equipment} onChange={(e) => setEquipment(e.target.value)}>
              {facets.equipment.map((v) => <option key={v}>{v}</option>)}
            </select>
            <Icon name="ChevronDown" size={14} className="pointer-events-none absolute right-3 top-[34px] text-muted" />
          </label>
          <label className="relative block">
            <span className="mono-label mb-1 block">Category</span>
            <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              {facets.categories.map((v) => <option key={v}>{v}</option>)}
            </select>
            <Icon name="ChevronDown" size={14} className="pointer-events-none absolute right-3 top-[34px] text-muted" />
          </label>
          <label className="relative block">
            <span className="mono-label mb-1 block">Level</span>
            <select className={selectClass} value={level} onChange={(e) => setLevel(e.target.value)}>
              {facets.levels.map((v) => <option key={v}>{v}</option>)}
            </select>
            <Icon name="ChevronDown" size={14} className="pointer-events-none absolute right-3 top-[34px] text-muted" />
          </label>
          <label className="relative block">
            <span className="mono-label mb-1 block">Source</span>
            <select className={selectClass} value={source} onChange={(e) => setSource(e.target.value)}>
              {facets.sources.map((v) => <option key={v}>{v}</option>)}
            </select>
            <Icon name="ChevronDown" size={14} className="pointer-events-none absolute right-3 top-[34px] text-muted" />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button size="sm" variant={savedOnly ? "primary" : "ghost"} icon="Bookmark" onClick={() => setSavedOnly((v) => !v)}>
            Saved only
          </Button>
          {activeFilters.length > 0 && (
            <Button size="sm" variant="subtle" onClick={clearAll}>Clear all</Button>
          )}
          <span className="mono-label ml-auto">{results.length.toLocaleString()} results</span>
        </div>

        {activeFilters.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Active filters">
            {activeFilters.map((f) => (
              <button key={f.label} onClick={f.clear} className="chip border border-line text-muted hover:border-line-strong hover:text-chalk">
                {f.label} <Icon name="X" size={11} />
              </button>
            ))}
          </div>
        )}
      </Card>

      {results.length === 0 ? (
        <EmptyState icon="Search" title="No matching exercises" description="Clear a filter or try a broader search term." />
      ) : (
        <>
          <div className="section-head">
            <div>
              <p className="section-code">Results</p>
              <h2 className="display text-2xl text-chalk">Showing {Math.min(limit, results.length).toLocaleString()} of {results.length.toLocaleString()}</h2>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {results.slice(0, limit).map((guide) => {
              const isOpen = open === guide.id;
              const logged = counts[guide.id] ?? 0;
              const isSaved = saved.includes(guide.id);
              return (
                <Card key={guide.id} className="flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="signal">{guide.level}</Badge>
                        <span className="mono-label text-[9px]">{sourceLabel(guide)}</span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold leading-snug text-chalk">{guide.name}</h3>
                    </div>
                    <button
                      aria-label={isSaved ? "Remove from saved" : "Save exercise"}
                      aria-pressed={isSaved}
                      onClick={() => toggleSaved(guide.id)}
                      className={cn("rounded-sm p-2", isSaved ? "text-signal-300" : "text-muted hover:text-chalk")}
                    >
                      <Icon name={isSaved ? "Check" : "Plus"} size={17} />
                    </button>
                  </div>
                  <p className="mono-label mt-2">{guide.muscles.join(" · ")}</p>
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1"><Icon name="Dumbbell" size={12} />{guide.equipment}</span>
                    <span className="inline-flex items-center gap-1"><Icon name="Activity" size={12} />{logged} sets logged</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link href={`/workouts?exercise=${guide.id}`}><Button size="sm" icon="Plus">Log this</Button></Link>
                    <Link href={`/exercises/${guide.id}`}><Button size="sm" variant="ghost" icon="Info">Details</Button></Link>
                    <Link href={`/workouts?tab=progress&exercise=${guide.id}`}><Button size="sm" variant="ghost" icon="TrendingUp">My history</Button></Link>
                  </div>
                  <div className="mt-3">
                    <Button variant="ghost" size="sm" full icon={isOpen ? "ChevronDown" : "ChevronRight"} onClick={() => setOpen(isOpen ? null : guide.id)}>
                      {isOpen ? "Hide form guide" : "View form guide"}
                    </Button>
                  </div>
                  {isOpen && (
                    <div className="mt-4 space-y-3 border-t border-line pt-4 text-xs leading-relaxed">
                      <div>
                        <p className="font-semibold text-chalk">Steps</p>
                        <ol className="mt-1 list-decimal space-y-1 pl-5 text-muted">
                          {guide.instructions.map((step, i) => <li key={`${guide.id}-${i}`}>{step}</li>)}
                        </ol>
                      </div>
                      <div className="border-l-2 border-signal bg-signal-50 p-2.5">
                        <p className="flex items-center gap-1.5 font-semibold text-signal-300"><Icon name="Shield" size={13} /> Safety</p>
                        <p className="mt-1 text-muted">{guide.safety}</p>
                      </div>
                      <p className="text-signal-300">Tip: {guide.tip}</p>
                      {guide.attribution && <p className="text-[10px] text-dim">{guide.attribution}</p>}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
          <div className="flex justify-center pt-2">
            {limit < results.length ? (
              <Button variant="ghost" icon="ChevronDown" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                Load {Math.min(PAGE_SIZE, results.length - limit)} more
              </Button>
            ) : (
              <p className="mono-label">All {results.length.toLocaleString()} exercises loaded</p>
            )}
          </div>
        </>
      )}

      <details className="panel p-4 sm:p-5">
        <summary className="cursor-pointer text-sm font-semibold text-chalk">Additional open source (wger)</summary>
        <div className="mt-4">
          <SectionTitle eyebrow="Live source" title="Open exercise library" subtitle="A small live sample from wger. The catalogue above is local and works offline." />
          {liveLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-32" />)}</div>
          ) : live.length === 0 ? (
            <p className="text-xs text-muted">The open library is temporarily unavailable. The catalogue above remains available offline.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {live.map((item) => (
                <div key={item.id} className="bg-surface-2 p-4">
                  <Badge tone="signal">{item.category}</Badge>
                  <p className="mt-2 text-sm font-semibold capitalize text-chalk">{item.name}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.description || "No description supplied."}</p>
                  {item.equipment.length > 0 && <p className="mono-label mt-2">Gear: {item.equipment.join(", ")}</p>}
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 text-[11px] text-muted">Source: <a className="text-signal-300 hover:underline" href="https://wger.de/en/software/api" target="_blank" rel="noreferrer">wger open exercise database</a></p>
        </div>
      </details>
    </div>
  );
}
