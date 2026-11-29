"use client";

import { useEffect, useRef, useState } from "react";
import { useGymStore } from "@/lib/store";

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 990; osc.type = "sine";
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.45);
    setTimeout(() => void ctx.close(), 600);
  } catch { /* audio unavailable */ }
}

/** Global floating rest timer pill. Persists across tab switches. +15s / skip. Audio alert on completion. */
export function RestTimerPill() {
  const restTimer = useGymStore((s) => s.restTimer);
  const addSeconds = useGymStore((s) => s.restTimerAddSeconds);
  const skip = useGymStore((s) => s.restTimerSkip);
  const soundOn = useGymStore((s) => s.workoutSettings.soundOn && s.preferences.soundEnabled);
  const [now, setNow] = useState(() => Date.now());
  const alertedRef = useRef(false);

  useEffect(() => {
    if (!restTimer.active) return;
    alertedRef.current = false;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [restTimer.active, restTimer.endsAt]);

  const remainingMs = restTimer.active && restTimer.endsAt !== null ? restTimer.endsAt - now : 0;
  const remaining = Math.max(0, Math.ceil(remainingMs / 1000));

  useEffect(() => {
    if (!restTimer.active) return;
    if (remainingMs <= 0 && !alertedRef.current) {
      alertedRef.current = true;
      if (soundOn) beep();
      skip(); // auto-clear; alert already fired
    }
  }, [remainingMs, restTimer.active, soundOn, skip]);

  if (!restTimer.active) return null;

  const total = Math.max(1, restTimer.totalSeconds);
  const pct = Math.max(0, Math.min(100, Math.round((remaining / total) * 100)));

  return (
    <div
      role="status"
      aria-label={`Rest timer ${remaining} seconds remaining`}
      className="fixed bottom-20 left-1/2 z-50 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center gap-3 border border-line border-l-2 border-l-signal bg-surface/95 p-3 shadow-[0_12px_32px_-16px_rgba(21,24,26,0.35)] backdrop-blur sm:bottom-4"
      style={{ borderRadius: "2px" }}
    >
      <div className="min-w-0 flex-1">
        <p className="mono-label text-signal-300">Rest · {restTimer.label ?? "Recover"}</p>
        <p className="font-sans text-2xl font-semibold leading-none tabular-nums text-chalk data-num" aria-live="off">{remaining}s</p>
        <div className="mt-1 h-1 w-full bg-line-strong/30"><div className="h-1 bg-signal transition-[width] duration-200" style={{ width: `${pct}%` }} /></div>
      </div>
      <button type="button" className="min-h-11 border border-line-strong/40 bg-bg px-3 font-mono text-[10px] uppercase tracking-widest text-chalk hover:bg-surface-2" aria-label="Add 15 seconds" onClick={() => addSeconds(15)}>+15s</button>
      <button type="button" className="min-h-11 bg-signal px-4 font-mono text-[10px] uppercase tracking-widest text-on-signal hover:bg-signal-600" aria-label="Skip rest" onClick={skip}>Skip</button>
    </div>
  );
}
