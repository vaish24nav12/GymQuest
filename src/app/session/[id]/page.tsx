"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useParams, useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import {
  getFollowSession,
  sessionTotalSets,
  VIDEO_ATTRIBUTION,
  type FollowExercise, type FollowSession,
} from "@/lib/sessions";
import { useGymStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { speakCue } from "@/lib/tts";
import { CUSTOM_ROUTINE_STORAGE_KEY } from "@/app/routines/[slug]/page";
import { adaptRoutineForReadiness } from "@/lib/routine-detail";
import { computeReadiness } from "@/lib/game";
import type { RoutineDetail } from "@/lib/routine-detail";

type Phase = "ready" | "countdown" | "work" | "rest" | "done";

interface CompletedSet {
  /** Follow-along exercise id, used to fill the session progress bar. */
  exerciseId: string;
  /** Exercise-library id, used so the set lands in the right history. */
  logId: string;
  exerciseName: string;
  setNumber: number;
  reps: number;
  weight: number;
  restSeconds: number;
  durationSeconds: number;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function clock(seconds: number) {
  const safe = Math.max(0, Math.round(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

export default function SessionPlayerPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState(() => getFollowSession(params?.id));
  const logSet = useGymStore((s) => s.logSet);
  const recordActivity = useGymStore((s) => s.recordActivity);
  const workoutSessions = useGymStore((s) => s.workoutSessions);
  const training = useGymStore((s) => s.trainingProfile);

  const [index, setIndex] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(3);
  const [left, setLeft] = useState(session.exercises[0].durationSeconds);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState<CompletedSet[]>([]);
  const [saved, setSaved] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [load, setLoad] = useState(0);

  const deadlineRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const soundRef = useRef(true);

  useEffect(() => {
    setMounted(true);
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(CUSTOM_ROUTINE_STORAGE_KEY);
      if (!raw) return;
      const custom = JSON.parse(raw) as FollowSession;
      if (custom?.id && custom.id === params?.id && Array.isArray(custom.exercises)) {
        setSession(custom);
        setIndex(0);
        setSetNo(1);
        setPhase("ready");
        setRunning(false);
        setLeft(custom.exercises[0]?.durationSeconds ?? 30);
      }
    } catch {
      // Corrupt sessionStorage should never break the stock session.
    }
  }, [params?.id]);

  useEffect(() => {
    const shell = document.getElementById("app-shell-main");
    if (!shell) return;
    shell.setAttribute("inert", "");
    shell.setAttribute("aria-hidden", "true");
    return () => {
      shell.removeAttribute("inert");
      shell.removeAttribute("aria-hidden");
    };
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem("gq-sound");
    if (stored === "off") {
      soundRef.current = false;
      setSoundOn(false);
    }
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const exercise: FollowExercise = session.exercises[Math.min(index, session.exercises.length - 1)];
  const totalSets = sessionTotalSets(session);
  const doneSets = completed.length;
  const workoutSettingsStore = useGymStore((s) => s.workoutSettings);
  const startRestTimer = useGymStore((s) => s.startRestTimer);
  const restTimerSkip = useGymStore((s) => s.restTimerSkip);
  const restSeconds = workoutSettingsStore.restTimerSeconds ?? exercise.restSeconds;
  const prepSeconds = workoutSettingsStore.prepTimerSeconds ?? 3;
  const duration = phase === "rest" ? restSeconds : exercise.durationSeconds;
  const fraction = phase === "ready" || phase === "countdown" ? 1 : Math.max(0, Math.min(1, left / Math.max(1, duration)));
  const ringColor = phase === "ready" ? "var(--color-line)" : "var(--color-signal)";
  const phaseLabel = phase === "ready" ? "READY" : phase === "countdown" ? "GET SET" : phase === "work" ? "WORK" : "REST";
  const completedForExercise = completed.filter((set) => set.exerciseId === exercise.id).length;
  // Smart progressive overload: reps prefill from last logged session for this exercise.
  // Readiness-aware adaptation (Home readiness score drives volume scaling + mobility suggestions).
  const restDates = useGymStore((s) => s.restDates);
  const activitySessions = useGymStore((s) => s.sessions);
  const readiness = useMemo(() => computeReadiness(activitySessions, restDates, false), [activitySessions, restDates]);
  const readinessAdaptation = useMemo(() => {
    const base: RoutineDetail = {
      slug: session.id, title: session.title, totalDurationSeconds: 0, exerciseCount: session.exercises.length,
      source: "follow-session", sourceId: session.id, sessionId: session.id, focus: session.focus,
      exercises: session.exercises.map((e) => ({ id: e.id, name: e.name, durationSeconds: e.durationSeconds, reps: e.reps, sets: e.sets, restSeconds: e.restSeconds, muscles: e.muscles, instructions: [], safety: "", tip: e.cue, equipment: session.equipment, category: session.focus, level: session.level, guideId: e.guideId ?? e.id })),
    };
    return adaptRoutineForReadiness(base, readiness);
  }, [session, readiness]);

  const workoutSettings = workoutSettingsStore;
  const soundEnabled = soundOn;
  // Settings Parity: TTS honors store `ttsEnabled` AND the in-session sound toggle.
  const ttsEnabled = workoutSettings.ttsEnabled && soundEnabled;
  const spokenDuration = (exercise.durationSeconds === 1 ? "1 second" : `${exercise.durationSeconds} seconds`);
  const prepStartCue = `Ready to go. The first ${spokenDuration}: ${exercise.name}.`;
  const speak = (text: string, fallback?: () => void) => speakCue(text, { ttsEnabled: ttsEnabled && soundRef.current, fallback, voiceRate: workoutSettings.voiceRate, voicePitch: workoutSettings.voicePitch });

  const lastWeights = useMemo(() => {
    const map = new Map<string, number>();
    for (const workout of workoutSessions) {
      for (const set of workout.sets) map.set(set.exerciseId, set.weight);
    }
    return map;
  }, [workoutSessions]);

  // lastReps keyed identically for smart progressive-overload auto-fill.
  const lastReps = useMemo(() => {
    const map = new Map<string, number>();
    for (const workout of workoutSessions) {
      for (const set of workout.sets) if (set.reps > 0) map.set(set.exerciseId, set.reps);
    }
    return map;
  }, [workoutSessions]);

  // Start each exercise at the weight the trainee used last time, so overload is one tap away.
  useEffect(() => {
    setLoad(lastWeights.get(exercise.guideId ?? exercise.id) ?? 0);
  }, [exercise.id, exercise.guideId, lastWeights]);

  const workSeconds = useMemo(
    () => completed.reduce((total, set) => total + set.durationSeconds, 0),
    [completed],
  );
  const kcal = Math.max(0, Math.round((workSeconds / 60) * 7));
  const uniqueExercises = new Set(completed.map((set) => set.exerciseId)).size;

  const ensureAudio = useCallback(() => {
    if (typeof window === "undefined") return null;
    const Ctor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioRef.current) audioRef.current = new Ctor();
    if (audioRef.current.state === "suspended") void audioRef.current.resume();
    return audioRef.current;
  }, []);

  const cue = useCallback(
    (frequency = 880, length = 0.08, gain = 0.045) => {
      if (!soundRef.current) return;
      const ctx = ensureAudio();
      if (!ctx) return;
      const oscillator = ctx.createOscillator();
      const amp = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
      oscillator.connect(amp);
      amp.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + length + 0.02);
    },
    [ensureAudio],
  );

  const startWork = useCallback(
    (seconds: number) => {
      deadlineRef.current = Date.now() + seconds * 1000;
      setLeft(seconds);
      setPhase("work");
      setRunning(true);
    },
    [],
  );

  const goToExercise = useCallback(
    (nextIndex: number) => {
      const next = session.exercises[nextIndex];
      if (!next) return;
      setIndex(nextIndex);
      setSetNo(1);
      setPhase("ready");
      setRunning(false);
      deadlineRef.current = null;
      setLeft(next.durationSeconds);
    },
    [session.exercises],
  );

  const finishSession = useCallback(() => {
    setPhase("done");
    setRunning(false);
    deadlineRef.current = null;
    cue(660, 0.12);
    window.setTimeout(() => cue(880, 0.12), 150);
    window.setTimeout(() => cue(1100, 0.2), 300);
  }, [cue]);

  const completeSet = useCallback(() => {
    const entry: CompletedSet = {
      exerciseId: exercise.id,
      logId: exercise.guideId ?? exercise.id,
      exerciseName: exercise.name,
      setNumber: setNo,
      reps: lastReps.get(exercise.guideId ?? exercise.id) ?? exercise.reps,
      weight: exercise.loaded ? load : 0,
      restSeconds: exercise.restSeconds,
      durationSeconds: exercise.durationSeconds,
    };
    setCompleted((list) => [...list, entry]);
    cue(880, 0.09);

    if (setNo < exercise.sets) {
      deadlineRef.current = Date.now() + restSeconds * 1000;
      setPhase("rest");
      setLeft(restSeconds);
      setRunning(true);
      startRestTimer(restSeconds, exercise.name); // global floating pill, persists across tab switches
      speak("Take a rest.", () => cue(520, 0.08));
    } else if (index + 1 < session.exercises.length) {
      goToExercise(index + 1);
    } else {
      finishSession();
    }
  }, [exercise, setNo, cue, load, index, session.exercises.length, goToExercise, finishSession]);

  const handleTimerEnd = useCallback(() => {
    if (phase === "work") {
      completeSet();
      return;
    }
    if (phase === "rest") {
      const nextSet = setNo + 1;
      if (nextSet <= exercise.sets) {
        setSetNo(nextSet);
        if (training.autoRestTimer) startWork(exercise.durationSeconds);
        else {
          setPhase("ready");
          setRunning(false);
          deadlineRef.current = null;
          setLeft(exercise.durationSeconds);
          cue(660, 0.08);
        }
      }
    }
  }, [phase, completeSet, setNo, exercise, training.autoRestTimer, startWork, cue]);

  useEffect(() => {
    if (!running || (phase !== "work" && phase !== "rest")) return;
    const id = window.setInterval(() => {
      const deadline = deadlineRef.current;
      if (!deadline) return;
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(id);
        handleTimerEnd();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [running, phase, handleTimerEnd]);

  useEffect(() => {
    if (phase !== "countdown" || count <= 0) return;
    const id = window.setTimeout(() => setCount((value) => value - 1), 800);
    return () => window.clearTimeout(id);
  }, [phase, count]);
  // prepTimerSeconds from Settings drives a prep delay before counting work starts.

  // keepScreenOn: Screen Wake Lock API, safely wrapped in try/catch.
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  useEffect(() => {
    let cancelled = false;
    async function acquire() {
      if (!workoutSettings.keepScreenOn) return;
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } };
        if (!nav.wakeLock?.request) return;
        const sentinel = await nav.wakeLock.request("screen");
        if (cancelled) { try { await sentinel.release(); } catch { /* ignore */ } return; }
        wakeLockRef.current = sentinel;
      } catch { /* Wake Lock unavailable/denied — safe no-op. */ }
    }
    if (running) void acquire();
    return () => {
      cancelled = true;
      const lock = wakeLockRef.current; wakeLockRef.current = null;
      if (lock) { try { void lock.release(); } catch { /* ignore */ } }
    };
  }, [running, workoutSettings.keepScreenOn]);

  useEffect(() => {
    if (phase !== "countdown") return;
    if (count > 0) {
      if (count < 3) cue(660, 0.06);
      return;
    }
    cue(990, 0.14);
    const id = window.setTimeout(() => {
      deadlineRef.current = Date.now() + exercise.durationSeconds * 1000;
      setLeft(exercise.durationSeconds);
      setPhase("work");
      setRunning(true);
      setCount(3);
    }, 450);
    return () => window.clearTimeout(id);
  }, [phase, count, exercise.durationSeconds, cue]);

  const midpointAnnounced = useRef(false);
  useEffect(() => { midpointAnnounced.current = false; }, [exercise.id, setNo, index, phase]);

  useEffect(() => {
    if (!running || (phase !== "work" && phase !== "rest")) return;
    if (left > 0 && left <= 3) cue(phase === "work" ? 880 : 520, 0.05, 0.035);
    if (phase === "work" && left === 3) speak("3, 2, 1, start.", () => cue(880, 0.05, 0.035));
    if (phase === "work" && !midpointAnnounced.current && left > 0 && left <= Math.ceil(duration / 2)) {
      midpointAnnounced.current = true;
      speak("Half the time. Keep your breathing even and steady.", () => cue(660, 0.05, 0.035));
    }
  }, [left, running, phase, cue, duration, exercise.id, setNo, index, speak]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (phase === "work" && running) void video.play().catch(() => {});
    else video.pause();
  }, [phase, running, exercise.id]);

  useEffect(() => {
    type LockNavigator = Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
    };
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const wakeLock = (navigator as LockNavigator).wakeLock;
    if ((phase === "work" || phase === "rest") && wakeLock) {
      wakeLock
        .request("screen")
        .then((lock) => {
          if (cancelled) void lock.release();
          else sentinel = lock;
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, [phase]);

  const startSet = () => {
    ensureAudio();
    cue(660, 0.06);
    speak(prepStartCue, () => cue(660, 0.08));
    setCount(prepSeconds > 0 ? prepSeconds : 3);
    setPhase("countdown");
  };

  const togglePause = () => {
    if (phase !== "work" && phase !== "rest") return;
    if (running) {
      const remaining = deadlineRef.current
        ? Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000))
        : left;
      deadlineRef.current = null;
      setLeft(remaining);
      setRunning(false);
      cue(440, 0.05);
    } else {
      deadlineRef.current = Date.now() + Math.max(1, left) * 1000;
      setRunning(true);
      ensureAudio();
      cue(660, 0.06);
    }
  };

  const skip = () => {
    cue(520, 0.05);
    if (phase === "rest") {
      const nextSet = setNo + 1;
      if (nextSet <= exercise.sets) {
        setSetNo(nextSet);
        if (training.autoRestTimer) startWork(exercise.durationSeconds);
        else {
          setPhase("ready");
          setRunning(false);
          deadlineRef.current = null;
          setLeft(exercise.durationSeconds);
        }
      }
      return;
    }
    if (phase === "ready") {
      if (index + 1 < session.exercises.length) goToExercise(index + 1);
      else finishSession();
      return;
    }
    if (phase === "work") {
      if (setNo < exercise.sets) {
        setSetNo(setNo + 1);
        setPhase("ready");
        setRunning(false);
        deadlineRef.current = null;
        setLeft(exercise.durationSeconds);
      } else if (index + 1 < session.exercises.length) {
        goToExercise(index + 1);
      } else {
        finishSession();
      }
    }
  };

  const requestClose = () => {
    if (completed.length > 0 || phase === "work" || phase === "rest" || phase === "countdown") {
      setLeaveOpen(true);
    } else {
      router.push("/sessions");
    }
  };

  const finish = () => {
    if (saved) return;
    setSaved(true);
    for (const set of completed) {
      logSet({
        exerciseId: set.logId,
        exerciseName: set.exerciseName,
        setNumber: set.setNumber,
        reps: set.reps,
        weight: set.weight,
        restSeconds: set.restSeconds,
      });
    }
    if (workSeconds > 0) {
      recordActivity("strength-learning", `Follow-along: ${session.title}`, workSeconds);
    }
    router.push("/sessions");
  };

  const reset = () => {
    setIndex(0);
    setSetNo(1);
    setCompleted([]);
    setPhase("ready");
    setRunning(false);
    setSaved(false);
    setCount(3);
    deadlineRef.current = null;
    setLeft(session.exercises[0].durationSeconds);
    setLoad(lastWeights.get(session.exercises[0].guideId ?? session.exercises[0].id) ?? 0);
  };

  const toggleSound = () => {
    const next = !soundOn;
    soundRef.current = next;
    setSoundOn(next);
    window.localStorage.setItem("gq-sound", next ? "on" : "off");
    if (next) {
      ensureAudio();
      cue(660, 0.06);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await rootRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen is blocked in some embedded browsers; the player still works.
    }
  };

  const nextStep = useMemo(() => {
    if (phase === "rest") {
      if (setNo < exercise.sets) {
        return { name: exercise.name, meta: `Set ${setNo + 1} of ${exercise.sets} · ${exercise.reps} reps`, poster: exercise.poster };
      }
      const next = session.exercises[index + 1];
      return next
        ? { name: next.name, meta: `Set 1 of ${next.sets} · ${next.reps} reps`, poster: next.poster }
        : null;
    }
    if (phase === "work") {
      if (setNo < exercise.sets) {
        return { name: exercise.name, meta: `Next: set ${setNo + 1} of ${exercise.sets}`, poster: exercise.poster };
      }
      const next = session.exercises[index + 1];
      return next
        ? { name: next.name, meta: `After ${exercise.name}`, poster: next.poster }
        : { name: "Session finish", meta: "Last set of the session", poster: exercise.poster };
    }
    const next = session.exercises[index + 1];
    return next
      ? { name: next.name, meta: `Then: ${next.sets} sets · ${next.reps} reps`, poster: next.poster }
      : { name: "Session finish", meta: "Last exercise", poster: exercise.poster };
  }, [phase, setNo, exercise, session.exercises, index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        event.preventDefault();
        if (leaveOpen) return;
        if (phase === "ready") startSet();
        else if (phase === "work" || phase === "rest") togglePause();
      } else if (event.key === "ArrowRight") {
        if (leaveOpen || phase === "done" || phase === "countdown") return;
        event.preventDefault();
        skip();
      } else if (event.key === "Escape") {
        if (leaveOpen) setLeaveOpen(false);
        else requestClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!mounted) return null;

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${session.title} follow-along player`}
      className="fixed inset-0 z-[100] flex h-[100dvh] flex-col overflow-hidden bg-bg"
    >
      {/* A faint printed still below a warm paper scrim keeps the studio calm and legible. */}
      <div className="absolute inset-0" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={exercise.poster} alt="" className="h-full w-full scale-110 object-cover opacity-[0.10] blur-3xl" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-bg/96 via-bg/86 to-bg/96" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,color-mix(in_srgb,var(--color-bg)_55%,transparent)_100%)]" />

      <header className="relative z-20 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-4">
        <div className="grid-shell mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close session"
            className="motion-press flex h-11 w-11 shrink-0 items-center justify-center border border-line-strong/40 bg-surface/90 text-chalk backdrop-blur-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            <Icon name="X" size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="mono-label truncate text-chalk">{session.title}</p>
            <div className="mt-2 flex gap-1" aria-label={`${doneSets} of ${totalSets} sets complete`}>
              {session.exercises.map((item, itemIndex) => {
                const done = completed.filter((set) => set.exerciseId === item.id).length;
                return (
                  <span key={item.id} className="h-1 flex-1 bg-line-strong/30">
                    <span
                      className={cn("block h-full transition-[width] duration-500", itemIndex === index ? "bg-signal" : "bg-signal/40")}
                      style={{ width: `${Math.min(100, (done / Math.max(1, item.sets)) * 100)}%` }}
                    />
                  </span>
                );
              })}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundOn ? "Mute sound cues" : "Enable sound cues"}
              aria-pressed={soundOn}
              className="motion-press flex h-11 w-11 items-center justify-center border border-line-strong/40 bg-surface/90 text-chalk backdrop-blur-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              <Icon name={soundOn ? "Volume2" : "VolumeX"} size={17} />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit full screen" : "Enter full screen"}
              className="motion-press hidden h-11 w-11 items-center justify-center border border-line-strong/40 bg-surface/90 text-chalk backdrop-blur-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal sm:flex"
            >
              <Icon name={fullscreen ? "Minimize2" : "Maximize2"} size={17} />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto">
        <div className="grid-shell grid-12 mx-auto items-center py-4 lg:py-6">
          {phase === "done" ? (
            <div className="col-span-full mx-auto w-full max-w-lg">
              <div className="panel-raised p-5 text-left sm:p-6">
                <div className="flex items-center gap-3">
                  <svg className="motion-pop h-12 w-12 shrink-0 text-signal-300" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="11" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
                    <path className="motion-check" d="M6.5 12.5l3.5 3.5 7.5-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <div className="min-w-0">
                    <p className="section-code">Session complete</p>
                    <h2 className="display truncate text-2xl text-chalk">{session.title}</h2>
                  </div>
                </div>
                <div className="ruled-grid mt-4 grid-cols-2">
                  {[
                    ["Time", clock(workSeconds)],
                    ["Sets", String(completed.length)],
                    ["Exercises", String(uniqueExercises)],
                    ["Kcal", String(kcal)],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-surface p-3">
                      <p className="mono-label text-[9px]">{label}</p>
                      <p className="mt-0.5 font-sans text-2xl font-semibold leading-none tabular-nums text-chalk data-num">{value}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-muted">
                  {completed.length > 0
                    ? `${completed.length} ${completed.length === 1 ? "set is" : "sets are"} ready to save to your workout history.`
                    : "No sets logged this time. Start over when you're ready."}
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Button full icon={completed.length > 0 ? "Check" : "ChevronRight"} onClick={finish}>
                    {completed.length > 0 ? "Save & finish" : "Back to sessions"}
                  </Button>
                  <Button full variant="ghost" icon="RotateCcw" onClick={reset}>Start over</Button>
                </div>
                <p className="mono-label mt-3 text-center text-[9px]">XP IS AWARDED PER LOGGED SET</p>
              </div>
            </div>
          ) : (
            <>
              {/* Exercise media: seven of twelve columns on the desktop grid. */}
              <section className="col-span-full lg:col-span-7" aria-label="Exercise demonstration">
                <div className="section-head">
                  <div>
                    <p className="section-code">Demonstration</p>
                    <p className="mono-label mt-1">Exercise {index + 1} of {session.exercises.length}</p>
                  </div>
                  <span className="mono-label text-dim">{phaseLabel}</span>
                </div>
                <div className="frame relative mt-3 overflow-hidden border border-line bg-surface">
                  <div className="relative aspect-video max-h-[clamp(200px,34dvh,380px)] w-full">
                    <video
                      ref={videoRef}
                      key={exercise.id}
                      src={exercise.video}
                      poster={exercise.poster}
                      loop
                      muted
                      playsInline
                      className={cn(
                        "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
                        phase === "rest" ? "opacity-50" : "opacity-100",
                      )}
                      aria-label={`${exercise.name} demonstration`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-bg/85 via-transparent to-bg/25" />
                    <span className="absolute left-3 top-3 border border-line bg-surface/90 px-1.5 py-0.5 mono-label text-chalk">
                      Demo
                    </span>
                    {/* The source clips carry a title card in this exact region. A caption plate covers it and reads as intentional. */}
                    <div className="absolute right-[2%] top-[57%] w-[47%] border-l-2 border-signal bg-surface/95 px-2 py-1.5 shadow-[0_8px_24px_-12px_rgba(21,24,26,0.3)]">
                      <p className="mono-label text-[8px] text-signal-300">Now</p>
                      <p className="display truncate text-sm leading-tight text-chalk">{exercise.name}</p>
                      <p className="mono-label text-[8px] text-muted">
                        {lastReps.get(exercise.guideId ?? exercise.id) ?? exercise.reps} reps · {exercise.loaded ? `${load} ${training.unit}` : "bodyweight"}
                      </p>
                    </div>
                    <span className="absolute bottom-2 left-3 mono-label text-[8px] text-dim">
                      {VIDEO_ATTRIBUTION.author}
                    </span>
                  </div>
                </div>
              </section>

              {/* Timer and set log: five of twelve columns on the desktop grid. */}
              <section className="col-span-full mt-6 lg:col-span-5 lg:mt-0">
                <div className="section-head">
                  <div>
                    <p className="section-code">{phaseLabel}</p>
                    <h1 className="display mt-1 text-3xl leading-none text-chalk sm:text-4xl">
                      {phase === "rest" ? "Recovery" : exercise.name}
                    </h1>
                  </div>
                </div>

                {readinessAdaptation.applied ? (
                  <div role="status" aria-label="Readiness-aware adjustment" className="border border-signal/30 bg-signal-50 px-3 py-2 text-left">
                    <p className="mono-label text-signal-300">Readiness {readiness.score} · suggested adjustments</p>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-muted">
                      {readinessAdaptation.adjustments.slice(0, 4).map((a, i) => <li key={i}>{a}</li>)}
                    </ul>
                  </div>
                ) : null}

                <div
                  className="panel relative mx-auto mt-4 flex h-[clamp(200px,28dvh,260px)] w-[clamp(200px,28dvh,260px)] items-center justify-center"
                  role="timer"
                  aria-label={`${phaseLabel.toLowerCase()}, ${clock(phase === "ready" ? exercise.durationSeconds : left)} remaining, set ${setNo} of ${exercise.sets}`}
                >
                  <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="60" cy="60" r={RING_RADIUS} fill="none" stroke="var(--color-line)" strokeWidth="2.5" />
                    <circle
                      cx="60"
                      cy="60"
                      r={RING_RADIUS}
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="2.5"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={RING_CIRCUMFERENCE * (1 - fraction)}
                      className="transition-[stroke-dashoffset] duration-300 ease-linear"
                    />
                    {[0, 90, 180, 270].map((angle) => (
                      <line
                        key={angle}
                        x1="60"
                        y1="2"
                        x2="60"
                        y2="6"
                        stroke="var(--color-line-strong)"
                        strokeWidth="1.5"
                        transform={`rotate(${angle} 60 60)`}
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    {phase === "countdown" ? (
                      <>
                        <p key={count} className="motion-pop font-sans text-[clamp(3rem,10vw,4.5rem)] font-semibold leading-none tabular-nums text-chalk data-num">
                          {count > 0 ? count : "GO"}
                        </p>
                        <p className="mono-label mt-1">SET {setNo} OF {exercise.sets}</p>
                      </>
                    ) : (
                      <>
                        <p className="mono-label">{phase === "rest" ? "REST" : phase === "ready" ? "DURATION" : "REMAINING"}</p>
                        <p className="mt-1 font-sans text-[clamp(2.25rem,7vw,3.25rem)] font-semibold leading-none tabular-nums text-chalk data-num">
                          {clock(phase === "ready" ? exercise.durationSeconds : left)}
                        </p>
                        <p className="mono-label mt-1 text-muted">
                          {phase === "rest" ? `SET ${setNo} DONE` : `SET ${setNo} OF ${exercise.sets}`}
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <p className="mt-4 line-clamp-2 max-w-md text-[11px] leading-relaxed text-muted sm:text-sm">
                  {phase === "rest"
                    ? `Breathe. ${Math.max(1, exercise.sets - setNo)} ${exercise.sets - setNo === 1 ? "set" : "sets"} of ${exercise.name} left.`
                    : exercise.cue}
                </p>

                <div className="mt-4 border-t border-line pt-3">
                  <div className="section-head mb-0">
                    <p className="mono-label">Set log</p>
                    <p className="mono-label text-signal-300">{completedForExercise} / {exercise.sets}</p>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5" aria-label={`${completedForExercise} of ${exercise.sets} sets complete`}>
                    {Array.from({ length: exercise.sets }).map((_, dot) => (
                      <span
                        key={dot}
                        className={cn(
                          "h-1.5 flex-1 transition-colors",
                          dot < completedForExercise ? "bg-signal" : dot === completedForExercise ? "bg-line-strong" : "bg-line",
                        )}
                      />
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      <footer className="relative z-20 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-4">
        <div className="grid-shell mx-auto">
          {phase !== "done" && phase !== "ready" && nextStep && (
            <div className="flex items-center gap-3 border border-line bg-surface/90 p-2.5 backdrop-blur-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={nextStep.poster} alt="" className="h-12 w-16 shrink-0 border border-line object-cover" />
              <div className="min-w-0 flex-1">
                <p className="mono-label text-[9px] text-dim">{phase === "rest" ? "UP NEXT" : "COMING UP"}</p>
                <p className="truncate text-xs font-semibold text-chalk">{nextStep.name}</p>
                <p className="mono-label truncate text-[9px]">{nextStep.meta}</p>
              </div>
              <Icon name="ChevronRight" size={14} className="shrink-0 text-signal-300" />
            </div>
          )}

          {phase === "ready" && (
            <>
              {exercise.loaded ? (
                <div className="mt-3 flex items-center justify-between gap-3 border border-line bg-surface/90 px-3 py-2 backdrop-blur-sm">
                  <div>
                    <p className="mono-label text-[9px]">Load</p>
                    <p className="display text-lg leading-tight text-chalk">
                      {load} <span className="mono-label text-muted">{training.unit}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLoad((value) => Math.max(0, Math.round((value - training.weightIncrement) * 10) / 10))}
                      aria-label="Decrease load"
                      className="motion-press flex h-11 w-11 items-center justify-center border border-line-strong/40 bg-surface text-xl leading-none text-chalk hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoad((value) => Math.round((value + training.weightIncrement) * 10) / 10)}
                      aria-label="Increase load"
                      className="motion-press flex h-11 w-11 items-center justify-center border border-line-strong/40 bg-surface text-xl leading-none text-chalk hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
                    >
                      +
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mono-label mt-3 border border-line bg-surface/90 px-3 py-2.5 text-center backdrop-blur-sm">
                  Bodyweight · logs at 0 {training.unit}
                </p>
              )}
              <div className="mt-2 flex items-center gap-2">
                <Button className="flex-1" size="lg" icon="Play" onClick={startSet}>Start set</Button>
                <button
                  type="button"
                  onClick={skip}
                  aria-label={index + 1 < session.exercises.length ? "Skip exercise" : "Finish session"}
                  className="motion-press flex h-12 w-12 shrink-0 items-center justify-center border border-line-strong/40 bg-surface text-chalk hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
                >
                  <Icon name="SkipForward" size={18} />
                </button>
              </div>
            </>
          )}

          {phase === "countdown" && (
            <div className="mt-3 flex items-center justify-center gap-3">
              <p className="mono-label">GET INTO POSITION</p>
              <button
                type="button"
                onClick={() => { setPhase("ready"); setCount(3); }}
                className="mono-label min-h-11 border border-line-strong/40 bg-surface px-3 text-chalk hover:border-line-strong"
              >
                Cancel
              </button>
            </div>
          )}

          {(phase === "work" || phase === "rest") && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={togglePause}
                aria-label={running ? "Pause timer" : "Resume timer"}
                className="motion-press flex h-14 w-14 shrink-0 items-center justify-center border-2 border-signal bg-signal text-on-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
              >
                <Icon name={running ? "Pause" : "Play"} size={22} />
              </button>
              <button
                type="button"
                onClick={skip}
                className="motion-press flex h-14 min-w-[8.5rem] items-center justify-center gap-2 bg-signal px-4 font-semibold text-on-signal transition-colors hover:bg-signal-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
              >
                <Icon name="SkipForward" size={16} />
                <span className="font-mono text-[10px] uppercase tracking-widest">{phase === "rest" ? "Skip rest" : "Skip set"}</span>
              </button>
              <button
                type="button"
                onClick={finishSession}
                aria-label="Finish session early"
                className="motion-press flex h-14 w-14 shrink-0 items-center justify-center border border-line-strong/40 bg-surface text-chalk hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
              >
                <Icon name="Flag" size={18} />
              </button>
            </div>
          )}

          <p className="mono-label mt-2 text-center text-[9px] text-dim">
            VIDEO: {VIDEO_ATTRIBUTION.author} · {VIDEO_ATTRIBUTION.license} · {VIDEO_ATTRIBUTION.source.toUpperCase()}
          </p>
        </div>
      </footer>

      {leaveOpen && (
        <div className="absolute inset-0 z-30 flex items-end justify-center bg-bg/85 p-4 backdrop-blur-sm sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-title"
            className="panel-raised w-full max-w-sm p-5 sm:p-6"
          >
            <p className="section-code">Leave session</p>
            <h2 id="leave-title" className="display mt-1 text-2xl text-chalk">End it here?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {completed.length > 0
                ? `${completed.length} completed ${completed.length === 1 ? "set" : "sets"} can still be saved.`
                : "No sets logged yet. Nothing will be saved."}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Button full autoFocus icon="Play" onClick={() => setLeaveOpen(false)}>Keep training</Button>
              {completed.length > 0 && (
                <Button full variant="ghost" icon="Check" onClick={finish}>
                  Save {completed.length} {completed.length === 1 ? "set" : "sets"} &amp; exit
                </Button>
              )}
              <button
                type="button"
                onClick={() => router.push("/sessions")}
                className="mono-label py-2 text-dim transition-colors hover:text-chalk"
              >
                Discard session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
