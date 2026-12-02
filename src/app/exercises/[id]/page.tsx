"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Badge, Button, Card, EmptyState, SectionTitle } from "@/components/ui";
import { findExercise } from "@/lib/exercise-media";
import { resolveExerciseMedia } from "@/lib/exercise-media";
import { useGymStore } from "@/lib/store";

export default function ExerciseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const guide = useMemo(() => findExercise(id), [id]);
  const saved = useGymStore((s) => s.savedExerciseIds);
  const toggleSaved = useGymStore((s) => s.toggleSavedExercise);
  const [showFull, setShowFull] = useState(false);

  if (!guide) {
    return (
      <div className="grid-shell space-y-6 py-6">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <Icon name="ArrowLeft" size={14} /> Back
        </Button>
        <EmptyState
          icon="Search"
          title="Exercise not found"
          description="This exercise is not in the local catalogue. Try the exercise library."
        />
        <Button onClick={() => router.push("/exercises")}>Open exercise library</Button>
      </div>
    );
  }

  const media = resolveExerciseMedia(guide);
  const isSaved = saved.includes(guide.id);
  const primary = guide.primaryMuscles?.length ? guide.primaryMuscles : guide.muscles;
  const secondary = guide.secondaryMuscles ?? [];

  return (
    <div className="grid-shell space-y-6 py-6">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <Icon name="ArrowLeft" size={14} /> Back
        </Button>
        <Button
          size="sm"
          variant={isSaved ? "subtle" : "primary"}
          onClick={() => toggleSaved(guide.id)}
          aria-pressed={isSaved}
        >
          <Icon name={isSaved ? "BookmarkCheck" : "Bookmark"} size={14} />
          {isSaved ? "Saved" : "Save exercise"}
        </Button>
      </div>

      <section className="panel-raised frame p-5 sm:p-7">
        <p className="mono-label">{guide.category} · {guide.level}</p>
        <h1 className="display mt-2 text-3xl text-chalk sm:text-4xl">{guide.name}</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge tone="signal">{guide.equipment}</Badge>
          {guide.movementPattern ? <Badge tone="neutral">{guide.movementPattern}</Badge> : null}
          <Badge tone="neutral">{guide.source ?? "built-in"}</Badge>
        </div>
        {guide.attribution ? (
          <p className="mt-3 text-xs text-muted">Source: {guide.attribution}</p>
        ) : null}
      </section>

      {/* Demonstration */}
      <Card className="p-4">
        <SectionTitle title="Demonstration" subtitle="Best available media for this exercise." />
        <div className="mt-3 overflow-hidden border border-line bg-surface-2">
          {media.kind === "video" && media.src ? (
            <video
              src={media.src}
              poster={media.poster ?? undefined}
              muted
              loop
              playsInline
              autoPlay
              controls
              className="block h-56 w-full object-cover"
              aria-label={`${guide.name} form video`}
            />
          ) : media.kind === "gif" && media.src ? (
            <img src={media.src} alt={`${guide.name} form`} className="block h-56 w-full object-cover" />
          ) : media.hasMedia && media.src ? (
            <img src={media.src} alt={`${guide.name} form`} className="block h-56 w-full object-cover" />
          ) : (
            <div className="flex h-56 w-full items-center justify-center gap-2 bg-surface-2" aria-hidden="true">
              <span className="flex h-11 w-11 items-center justify-center border border-signal bg-surface text-signal-300">
                <Icon name="ImageOff" size={18} />
              </span>
              <span className="text-xs text-muted">No demonstration available</span>
            </div>
          )}
        </div>
        {media.frames.length > 1 ? (
          <p className="mono-label mt-2">Frames available: {media.frames.length}</p>
        ) : null}
        {!media.hasMedia ? (
          <p className="mt-2 text-xs text-muted">
            No demonstration media is available for this exercise. Follow the written instructions below.
          </p>
        ) : null}
      </Card>

      {/* Muscles */}
      <Card className="p-4">
        <SectionTitle title="Target muscles" subtitle="Primary and secondary, where the source provides them." />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="mono-label">Primary</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {primary.map((m) => <Badge key={m} tone="signal">{m}</Badge>)}
              {primary.length === 0 ? <span className="text-xs text-muted">Not specified</span> : null}
            </div>
          </div>
          <div>
            <p className="mono-label">Secondary</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {secondary.length ? secondary.map((m) => <Badge key={m} tone="neutral">{m}</Badge>) : <span className="text-xs text-muted">None listed</span>}
            </div>
          </div>
        </div>
      </Card>

      {/* Instructions */}
      <Card className="p-4">
        <SectionTitle title="Instructions" subtitle="Step-by-step from the source data." />
        {guide.instructions.length === 0 ? (
          <p className="text-sm text-muted">No instructions available in the source data.</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {guide.instructions.map((step, i) => (
              <li key={`${step}-${i}`} className="flex gap-3 text-sm text-muted">
                <span className="text-signal-300 font-semibold">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {/* Technique & safety */}
      <Card className="p-4">
        <SectionTitle title="Technique & safety" />
        <div className="mt-3 space-y-3 text-sm">
          <p className="border-l-2 border-ember bg-ember/5 p-3 text-ember-700">Safety: {guide.safety}</p>
          <p className="text-muted"><span className="mono-label text-chalk">Tip:</span> {guide.tip}</p>
        </div>
        {guide.commonMistakes && guide.commonMistakes.length > 0 ? (
          <div className="mt-3">
            <p className="mono-label">Common mistakes</p>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {guide.commonMistakes.map((m, i) => <li key={i}>· {m}</li>)}
            </ul>
          </div>
        ) : null}
        {guide.variations && guide.variations.length > 0 ? (
          <div className="mt-3">
            <p className="mono-label">Variations</p>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {guide.variations.map((v, i) => <li key={i}>· {v}</li>)}
            </ul>
          </div>
        ) : null}
        {guide.alternatives && guide.alternatives.length > 0 ? (
          <div className="mt-3">
            <p className="mono-label">Alternatives</p>
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {guide.alternatives.map((a, i) => <li key={i}>· {a}</li>)}
            </ul>
          </div>
        ) : null}
      </Card>

      {guide.instructionsByLanguage && Object.keys(guide.instructionsByLanguage).length > 0 ? (
        <Card className="p-4">
          <SectionTitle title="Other languages" />
          <div className="mt-3 space-y-3">
            {Object.entries(guide.instructionsByLanguage).map(([lang, steps]) => (
              <div key={lang}>
                <p className="mono-label">{lang}</p>
                <ol className="mt-1 space-y-1 text-sm text-muted">
                  {steps.map((s, i) => <li key={i}>{i + 1}. {s}</li>)}
                </ol>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}