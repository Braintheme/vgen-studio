// Pure timing of a scene list: scenes one after another, each fading in over the previous one.

/** The crossfade between two scenes (marketing-studio's xfade). */
export const CROSSFADE_SEC = 0.35;
/** The text of a scene fades in after it starts. */
export const TEXT_FADE = { startSec: 0.12, durationSec: 0.3 } as const;
/** A photo scene pushes in slowly up to a limit (marketing-studio's zoompan: +0.0007 per frame at 30 fps). */
export const PHOTO_PUSH = { perSec: 0.021, max: 1.12 } as const;

export interface SceneSpan {
  /** First and past-the-last frame. */
  readonly from: number;
  readonly to: number;
  /** Frames over which it fades in over the previous scene (0 for the first). */
  readonly fadeIn: number;
}

export interface SceneTimeline {
  readonly scenes: readonly SceneSpan[];
  readonly totalFrames: number;
}

export interface SceneTimelineInput {
  readonly fps: number;
  /** Each scene's length, seconds (every one longer than the crossfade). */
  readonly durationsSec: readonly number[];
  readonly crossfadeSec?: number;
}

/**
 * Scenes overlapping by the crossfade: the total is the sum of the lengths less one crossfade per
 * seam. Frames are rounded from exact times, so a long list does not drift.
 */
export const sceneTimeline = ({
  fps,
  durationsSec,
  crossfadeSec = CROSSFADE_SEC,
}: SceneTimelineInput): SceneTimeline => {
  // Rounded to a micro-frame first: 3.15 s × 30 is 94.5, not 94.4999….
  const frameAt = (sec: number): number => Math.round(Math.round(sec * fps * 1e6) / 1e6);
  const scenes: SceneSpan[] = [];
  let startSec = 0;
  for (const durationSec of durationsSec) {
    const from = frameAt(startSec);
    const previous = scenes.at(-1);
    scenes.push({
      from,
      to: frameAt(startSec + durationSec),
      fadeIn: previous ? Math.max(0, previous.to - from) : 0,
    });
    startSec += durationSec - crossfadeSec;
  }
  return { scenes, totalFrames: Math.max(1, scenes.at(-1)?.to ?? 1) };
};

/** The opacity of a scene's text at a frame of the scene. */
export const textFadeAt = (localFrame: number, fps: number): number => {
  const start = TEXT_FADE.startSec * fps;
  const length = TEXT_FADE.durationSec * fps;
  return Math.min(1, Math.max(0, (localFrame - start) / length));
};

/** The push-in of a photo scene at a frame of the scene. */
export const photoPushAt = (localFrame: number, fps: number): number =>
  Math.min(PHOTO_PUSH.max, 1 + (PHOTO_PUSH.perSec * Math.max(0, localFrame)) / fps);

/** A frame showing scene `index` settled: faded in, its text in full. */
export const settledFrame = (timeline: SceneTimeline, index: number, fps: number): number => {
  const span = timeline.scenes[Math.min(Math.max(0, index), timeline.scenes.length - 1)];
  if (!span) return 0;
  const settled = Math.max(span.fadeIn, Math.ceil((TEXT_FADE.startSec + TEXT_FADE.durationSec) * fps));
  return Math.min(span.to - 1, span.from + settled);
};
