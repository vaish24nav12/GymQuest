"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card, Modal } from "./ui";
import { Icon } from "./Icon";
import type { ExerciseGuide } from "@/lib/workouts";
import type { FollowExercise } from "@/lib/sessions";
import type { RoutineExercise } from "@/lib/routine-detail";

export type PreviewableExercise = (ExerciseGuide | FollowExercise | RoutineExercise) & { durationSeconds?: number };

interface ExercisePreviewModalProps {
  open: boolean;
  onClose: () => void;
  exercise: PreviewableExercise;
  durationSeconds?: number;
  reps?: number;
  mode?: "duration" | "reps";
  onDurationChange?: (next: number) => void;
  onRepsChange?: (next: number) => void;
}

function read<T>(obj: object, key: string, fallback: T): T {
  const value = (obj as Record<string, unknown>)[key];
  return value === undefined || value === null ? fallback : (value as T);
}

export function ExercisePreviewModal({
  open,
  onClose,
  exercise,
  durationSeconds,
  reps,
  mode = "duration",
  onDurationChange,
  onRepsChange,
}: ExercisePreviewModalProps) {
  const name = read<string>(exercise, "name", "Exercise");
  const muscles = read<string[]>(exercise, "muscles", ["Full body"]);
  const instructions = read<string[]>(exercise, "instructions", [read<string>(exercise, "cue", "Move with control."), "Stop if anything hurts."]);
  const safety = read<string>(exercise, "safety", "Stop if anything hurts.");
  const tip = read<string>(exercise, "tip", read<string>(exercise, "cue", "Move with control."));
  const equipment = read<string>(exercise, "equipment", "None");
  const category = read<string>(exercise, "category", "Strength");
  const level = read<string>(exercise, "level", "Beginner");
  const video = read<string>(exercise, "video", "");
  const poster = read<string>(exercise, "poster", read<string>(exercise, "image", ""));
  // strict metadata
  const primaryMuscles = read<string[]>(exercise, "primaryMuscles", muscles.slice(0, 1));
  const secondaryMuscles = read<string[]>(exercise, "secondaryMuscles", muscles.slice(1));
  const gifUrl = read<string>(exercise, "gifUrl", read<string>(exercise, "mediaGifUrl", ""));
  const frames = read<string[]>(exercise, "frames", []);
  const currentDuration = Math.max(5, durationSeconds ?? read<number>(exercise, "durationSeconds", 30));
  const currentReps = Math.max(1, reps ?? read<number>(exercise, "reps", 10));

  const adjustDuration = (delta: number) => onDurationChange?.(Math.max(5, currentDuration + delta));
  const adjustReps = (delta: number) => onRepsChange?.(Math.max(1, currentReps + delta));

  return (
    <Modal open={open} onClose={onClose} title={name} size="md">
      <div className="space-y-4">
        <Card className="p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="mono-label">Form demo</p>
            <Badge tone="mint">{mode === "reps" ? `${currentReps} reps` : `${currentDuration}s`}</Badge>
          </div>
          <div className="relative mt-3 border border-dashed border-line bg-surface-2/70" aria-label={`${name} looping form preview`}>
            <LoopingPreview name={name} gifUrl={gifUrl} frames={frames} video={video} poster={poster} />
          </div>
          {poster ? <p className="mono-label mt-2 truncate">Poster: {poster}</p> : null}
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-2 p-3">
          <div>
            <p className="mono-label">{mode === "reps" ? "Reps for this session" : "Duration for this session"}</p>
            <p className="display text-2xl text-chalk">{mode === "reps" ? currentReps : `${currentDuration}s`}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" aria-label={mode === "reps" ? "Decrease reps" : "Decrease duration 5 seconds"} onClick={() => mode === "reps" ? adjustReps(-1) : adjustDuration(-5)}>−</Button>
            <Button size="sm" variant="ghost" aria-label={mode === "reps" ? "Increase reps" : "Increase duration 5 seconds"} onClick={() => mode === "reps" ? adjustReps(1) : adjustDuration(5)}>+</Button>
          </div>
        </div>

        <div>
          <p className="mono-label">Focus Area</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {muscles.map((muscle) => <Badge key={muscle} tone="signal">{muscle}</Badge>)}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div><p className="mono-label">Primary muscles</p><div className="mt-2 flex flex-wrap gap-1">{primaryMuscles.map((m) => <Badge key={m} tone="signal">{m}</Badge>)}</div></div>
          <div><p className="mono-label">Secondary muscles</p><div className="mt-2 flex flex-wrap gap-1">{secondaryMuscles.length ? secondaryMuscles.map((m) => <Badge key={m} tone="neutral">{m}</Badge>) : <span className="text-xs text-muted">None listed</span>}</div></div>
        </div>
        <p className="mono-label">Equipment · {equipment}</p>

        <div className="text-xs text-muted">
          <p className="mono-label">{category} · {level} · {equipment}</p>
        </div>

        <div>
          <p className="mono-label">Step-by-step instructions</p>
          <ol className="mt-2 space-y-2">
            {instructions.map((step, i) => <li key={`${step}-${i}`} className="flex gap-3 text-sm text-muted"><span className="text-signal-300">{i + 1}.</span>{step}</li>)}
          </ol>
        </div>

        <p className="border-l-2 border-ember bg-ember/5 p-3 text-xs text-ember">Safety: {safety}</p>
        <p className="text-xs text-mint">Tip: {tip}</p>
      </div>
    </Modal>
  );
}


function LoopingPreview({ name, gifUrl, frames, video, poster }: { name: string; gifUrl: string; frames: string[]; video: string; poster: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (gifUrl || video || frames.length < 2) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 700);
    return () => window.clearInterval(id);
  }, [gifUrl, video, frames.length]);
  const src = gifUrl || (frames.length ? frames[tick % frames.length] : (poster || ""));
  if (video) return <video src={video} poster={poster || undefined} muted loop playsInline autoPlay className="block h-40 w-full object-cover" aria-label={`${name} looping form video`} />;
  if (src) return <img src={src} alt={`${name} form frame`} className="block h-40 w-full object-cover" />;
  return (
    <div className="flex h-40 w-full items-center justify-center gap-2 bg-surface-2/70" aria-hidden="true">
      <span className="flex h-11 w-11 items-center justify-center border border-signal bg-surface text-signal-300"><Icon name="Play" size={18} /></span>
      <span className="text-xs text-muted">Animated form preview</span>
    </div>
  );
}
