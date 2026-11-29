import { EXERCISE_GUIDES } from "./workouts";
import type { ExerciseGuide } from "./workouts";

export interface ResolvedMedia {
  /** Best primary media URL (image/gif/video). */
  src: string | null;
  /** Kind of the primary media. */
  kind: "video" | "gif" | "image" | "none";
  /** Poster image for video. */
  poster: string | null;
  /** Frames for a stepped preview. */
  frames: string[];
  /** Whether any media is available. */
  hasMedia: boolean;
}

/** Pick the best available demonstration media without fabricating anything. */
export function resolveExerciseMedia(guide: ExerciseGuide | null | undefined): ResolvedMedia {
  if (!guide) return { src: null, kind: "none", poster: null, frames: [], hasMedia: false };

  const frames = Array.isArray(guide.frames) ? guide.frames.filter(Boolean) : [];
  const video = guide.videoUrl && typeof guide.videoUrl === "string" ? guide.videoUrl : null;
  const gif = guide.mediaGifUrl && typeof guide.mediaGifUrl === "string" ? guide.mediaGifUrl : null;
  const image = guide.thumbnailUrl || guide.image || null;

  if (video) {
    return { src: video, kind: "video", poster: image, frames, hasMedia: true };
  }
  if (gif) {
    return { src: gif, kind: "gif", poster: image, frames, hasMedia: true };
  }
  if (frames.length > 0) {
    return { src: frames[0], kind: "image", poster: frames[0], frames, hasMedia: true };
  }
  if (image) {
    return { src: image, kind: "image", poster: image, frames: [], hasMedia: true };
  }
  return { src: null, kind: "none", poster: null, frames: [], hasMedia: false };
}

/** Find an exercise guide by id, with a tolerant fallback for prefixed ids. */
export function findExercise(id: string | undefined): ExerciseGuide | undefined {
  if (!id) return undefined;
  return (
    EXERCISE_GUIDES.find((g) => g.id === id) ??
    EXERCISE_GUIDES.find((g) => g.id === id.replace(/^fed-|^ed-|^wger-/, "")) ??
    EXERCISE_GUIDES.find((g) => g.id.endsWith(id))
  );
}