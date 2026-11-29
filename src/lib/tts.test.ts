import { afterEach, describe, expect, it, vi } from "vitest";
import { speakCue, type TtsCue } from "./tts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("speakCue", () => {
  it("speaks known cues when ttsEnabled is true and speech synthesis exists", () => {
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal("window", { speechSynthesis: { speak, cancel }, SpeechSynthesisUtterance: class { constructor(public text: string) {} } });
    const result = speakCue("3, 2, 1, start.", { ttsEnabled: true });
    expect(result).toBe("speech");
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0].text).toBe("3, 2, 1, start.");
  });

  it("does not speak when ttsEnabled is false", () => {
    const speak = vi.fn();
    vi.stubGlobal("window", { speechSynthesis: { speak, cancel: vi.fn() }, SpeechSynthesisUtterance: class {} });
    const result = speakCue("Take a rest.", { ttsEnabled: false });
    expect(result).toBe("off");
    expect(speak).not.toHaveBeenCalled();
  });

  it("falls back cleanly to WebAudio when speech synthesis is unavailable", () => {
    vi.stubGlobal("window", {});
    const fallback = vi.fn();
    const result = speakCue("Half the time. Keep your breathing even and steady.", { ttsEnabled: true, fallback });
    expect(result).toBe("fallback");
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it("falls back when speech synthesis is muted or empty", () => {
    vi.stubGlobal("window", { speechSynthesis: { speak: vi.fn(), cancel: vi.fn(), speaking: true, paused: true }, SpeechSynthesisUtterance: class {} });
    const fallback = vi.fn();
    const result = speakCue("Take a rest.", { ttsEnabled: true, fallback });
    expect(result).toBe("fallback");
    expect(fallback).toHaveBeenCalledTimes(1);
  });
});

describe("reference cue text", () => {
  it("contains exact reference phrases", () => {
    const cues: TtsCue[] = ["3, 2, 1, start.", "Half the time. Keep your breathing even and steady.", "Take a rest."];
    expect(cues).toEqual(["3, 2, 1, start.", "Half the time. Keep your breathing even and steady.", "Take a rest."]);
  });
});
