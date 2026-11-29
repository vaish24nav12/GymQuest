export type TtsCue = "3, 2, 1, start." | "Half the time. Keep your breathing even and steady." | "Take a rest." | string;
export type TtsResult = "speech" | "fallback" | "off";

export interface SpeakOptions {
  ttsEnabled: boolean;
  fallback?: () => void;
  voiceRate?: number;   // 0.5–1.5, default 1
  voicePitch?: number;  // 0.5–1.5, default 1
}

type SpeechSynthesisLike = {
  speak: (utterance: unknown) => void;
  cancel?: () => void;
  speaking?: boolean;
  paused?: boolean;
};

type SpeechWindow = {
  speechSynthesis?: SpeechSynthesisLike;
  SpeechSynthesisUtterance?: new (text: string) => { text: string };
};

export function speakCue(text: TtsCue, options: SpeakOptions): TtsResult {
  if (!options.ttsEnabled) return "off";

  const root = globalThis as unknown as { window?: SpeechWindow; SpeechSynthesisUtterance?: SpeechWindow["SpeechSynthesisUtterance"] };
  const win = root.window;
  const synthesis = win?.speechSynthesis;
  const Utterance = win?.SpeechSynthesisUtterance ?? root.SpeechSynthesisUtterance;

  if (!synthesis || typeof synthesis.speak !== "function" || !Utterance) {
    options.fallback?.();
    return "fallback";
  }

  // Muted or empty speech engine: don't swallow the cue; use existing WebAudio.
  if (synthesis.paused || (synthesis.speaking && synthesis.paused)) {
    options.fallback?.();
    return "fallback";
  }

  const utterance = new Utterance(text);
  utterance.text = text;
  (utterance as { rate?: number }).rate = Math.max(0.5, Math.min(1.5, options.voiceRate ?? 1));
  (utterance as { pitch?: number }).pitch = Math.max(0.5, Math.min(1.5, options.voicePitch ?? 1));
  if (!synthesis.speaking) synthesis.cancel?.();
  synthesis.speak(utterance);
  return "speech";
}

export const TTS_ENABLED_STORAGE_KEY = "gq-tts";
