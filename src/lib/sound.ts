/** Tiny procedural chimes — no binary assets, no network calls, no tracking. */
type Chime = "level" | "achievement" | "quest" | "tap";

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

export function playChime(kind: Chime, enabled: boolean) {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();

  const notes =
    kind === "level"
      ? [523.25, 659.25, 783.99, 1046.5]
      : kind === "achievement"
        ? [659.25, 987.77]
        : kind === "quest"
          ? [523.25, 783.99]
          : [440];

  notes.forEach((frequency, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    const start = ctx.currentTime + index * 0.11;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(kind === "level" ? 0.09 : 0.05, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.34);
  });
}
