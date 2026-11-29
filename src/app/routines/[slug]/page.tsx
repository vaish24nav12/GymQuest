"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Badge, Button, Card, EmptyState, SectionTitle } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { ExercisePreviewModal } from "@/components/ExercisePreviewModal";
import {
  adjustExerciseDuration,
  adjustExerciseReps,
  resolveRoutine,
  routineToFollowSession,
  type RoutineDetail,
  type RoutineExercise,
} from "@/lib/routine-detail";

export const CUSTOM_ROUTINE_STORAGE_KEY = "gq-custom-routine";

function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function RoutineDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";
  const base = useMemo(() => resolveRoutine(slug), [slug]);
  const [routine, setRoutine] = useState<RoutineDetail | null>(null);
  const [preview, setPreview] = useState<RoutineExercise | null>(null);

  useEffect(() => { setRoutine(base); }, [base]);

  if (!routine) {
    return (
      <div className="space-y-4">
        <EmptyState icon="Dumbbell" title="Routine not found" description={`No routine for /routines/${slug}.`} />
        <Button onClick={() => router.push("/sessions")}>Back to Discover</Button>
      </div>
    );
  }

  const editDuration = (exerciseId: string, deltaSeconds: number) => {
    setRoutine((current) => current ? adjustExerciseDuration(current, exerciseId, deltaSeconds) : current);
    setPreview((current) => current?.id === exerciseId ? { ...current, durationSeconds: Math.max(5, current.durationSeconds + deltaSeconds) } : current);
  };

  const editReps = (exerciseId: string, deltaReps: number) => {
    setRoutine((current) => current ? adjustExerciseReps(current, exerciseId, deltaReps) : current);
    setPreview((current) => current?.id === exerciseId ? { ...current, reps: Math.max(1, current.reps + deltaReps) } : current);
  };

  const start = () => {
    if (!routine) return;
    const session = routineToFollowSession(routine);
    if (typeof window !== "undefined") window.sessionStorage.setItem(CUSTOM_ROUTINE_STORAGE_KEY, JSON.stringify(session));
    router.push(`/session/${session.id}`);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="photo-lift frame border border-line p-5 sm:p-7">
        <p className="section-code">Routine detail</p>
        <h1 className="mt-2 display text-4xl leading-none text-chalk sm:text-5xl">{routine.title}</h1>
        {routine.description ? <p className="mt-3 max-w-xl text-sm text-muted">{routine.description}</p> : null}
        <div className="mono-label mt-4 flex flex-wrap gap-x-4 gap-y-2">
          <span>{formatDuration(routine.totalDurationSeconds)}</span>
          <span>·</span>
          <span>{routine.exerciseCount} EXERCISES</span>
          {routine.focus ? <><span>·</span><span>{routine.focus.toUpperCase()}</span></> : null}
          <span>·</span>
          <span>{routine.source.toUpperCase()}</span>
        </div>
      </div>

      <Card className="p-5">
        <SectionTitle eyebrow="Exercise list" title="Ordered exercises" subtitle="Tap a row to inspect, edit duration/reps for this session." />
        <ol className="motion-stagger divide-y divide-line border-t border-line">
          {routine.exercises.map((exercise, index) => (
            <li key={`${exercise.id}-${index}`}>
              <button
                type="button"
                onClick={() => setPreview(exercise)}
                className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-surface-2"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-line text-signal-300 font-mono text-xs">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-chalk">{exercise.name}</span>
                  <span className="mono-label mt-1 block truncate">
                    {exercise.sets}× · {exercise.durationSeconds}s · {exercise.reps} reps · {exercise.restSeconds}s rest · {exercise.muscles.slice(0, 3).join(", ")}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-signal-300">
                  <Icon name="ChevronRight" size={14} />
                  <span className="mono-label">Inspect / edit</span>
                </span>
              </button>
              <div className="flex flex-wrap gap-1 pb-3 pl-12" onClick={(event) => event.stopPropagation()}>
                <Badge tone="neutral">{exercise.durationSeconds}s</Badge>
                <Badge tone="neutral">{exercise.reps} reps</Badge>
                {exercise.muscles.slice(0, 3).map((muscle) => <Badge key={muscle} tone="signal">{muscle}</Badge>)}
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="sticky bottom-20 z-20 border border-signal bg-bg/95 p-3 backdrop-blur sm:bottom-4">
        <Button full size="lg" icon="Play" onClick={start}>
          Start · {formatDuration(routine.totalDurationSeconds)} · {routine.exerciseCount} exercises
        </Button>
      </div>

      {preview ? (
        <ExercisePreviewModal
          open={Boolean(preview)}
          onClose={() => setPreview(null)}
          exercise={preview}
          durationSeconds={preview.durationSeconds}
          reps={preview.reps}
          mode="duration"
          onDurationChange={(next) => { if (preview) editDuration(preview.id, next - preview.durationSeconds); }}
          onRepsChange={(next) => { if (preview) editReps(preview.id, next - preview.reps); }}
        />
      ) : null}
    </div>
  );
}
