// Pure timing of the nested zoom-out (references/6): no React / Remotion imports.
//
// The camera's place in the chain is one number, `position`: 0 = the first photo fills the frame,
// k = photo k fills the frame (with every earlier photo nested in it). Each zoom (link) moves it
// by one; links may overlap (the next pull-back starts before the last one has settled), and the
// stop-motion look samples it on a pose grid that runs through the whole video.
import { seeded } from '../../core/random.js';

export interface NestTiming {
  /** The first photo alone, full frame, before the first zoom. */
  readonly firstHoldSec: number;
  /** One zoom: a photo shrinking into its spot on the next one. */
  readonly zoomSec: number;
  /** Pause after each zoom but the last. */
  readonly holdSec: number;
  /** Pause after the last zoom. */
  readonly endHoldSec: number;
}

export interface NestRhythm {
  /** 0..1: how much zoom lengths, pauses, step lengths and step sizes vary (seeded). 0 = even. */
  readonly variety: number;
  /** 0..1: share of a zoom by which the next one starts early, so the camera never stops. */
  readonly carry: number;
  readonly seed: number;
  /** A slow-motion zoom near the end (references/6/ref-d), or `null`. */
  readonly slow: NestSlow | null;
}

export interface NestSlow {
  /** How much longer the slow zoom lasts (1 = twice as long). */
  readonly extra: number;
  /** Which zoom from the end: 1 = the last one, 2 = the one before it. */
  readonly fromEnd: number;
}

export interface NestMotion {
  /** `null`: smooth; else the poses per second of the stop-motion look. */
  readonly posesPerSec: number | null;
  /** Mix the previous pose into the first frame of each new one (stepped only). */
  readonly frameBlend: boolean;
}

export interface NestLink {
  /** Index of the photo the zoom lands on (1..count - 1); photo `to - 1` shrinks into it. */
  readonly to: number;
  readonly start: number;
  readonly frames: number;
}

/** Stop-motion poses: pose `i` is on screen from `starts[i]` and shows the camera at `samples[i]`. */
export interface NestPoses {
  readonly starts: readonly number[];
  readonly samples: readonly number[];
}

export interface NestTimeline {
  readonly links: readonly NestLink[];
  /** Index of the slow-motion link (an even glide, see `slowGlide`), or `null`. */
  readonly slowLink: number | null;
  readonly totalFrames: number;
  /** `null` when smooth. */
  readonly poses: NestPoses | null;
}

/** The time a frame shows (a pose's sample in stop-motion) and the pose to mix in under it. */
export interface NestState {
  readonly time: number;
  /** The previous pose's time on the first frame of a new pose (frame blend), else `null`. */
  readonly blendTime: number | null;
  /** Index of the pose on screen (the frame itself when smooth). */
  readonly pose: number;
}

/** At full variety: zoom lengths ±25 %, pauses ±60 %, step lengths ±50 %. */
const SPREAD_ZOOM = 0.5;
const SPREAD_HOLD = 1.2;
const SPREAD_STEP = 1;
/** At full variety a pose lands up to this share of its length early or late (uneven steps). */
const POSE_SHIFT = 0.3;

/** Photos the chain is built from: at least two (placeholders fill an empty slot). */
export const nestPhotoCount = (photos: number): number => Math.max(2, photos);

/** Seeded factors around 1 whose mean is exactly 1 (the total length stays as set). */
const factors = (count: number, rhythm: NestRhythm, key: string, width: number): number[] => {
  const raw = Array.from(
    { length: count },
    (_, index) => 1 + (seeded(rhythm.seed, `${key}-${index}`) - 0.5) * width * rhythm.variety,
  );
  const mean = raw.reduce((sum, value) => sum + value, 0) / Math.max(1, count);
  return raw.map((value) => value / mean);
};

const posesOf = (totalFrames: number, rhythm: NestRhythm, posesPerSec: number, fps: number): NestPoses => {
  const base = Math.max(1, fps / posesPerSec);
  const starts: number[] = [];
  let exact = 0;
  let start = 0;
  // Pose boundaries follow the exact (fractional) cadence: 8 poses/s at 30 fps = 4, 4, 4, 3, ...
  while (start < totalFrames) {
    starts.push(start);
    const spread = 1 + (seeded(rhythm.seed, `step-${starts.length}`) - 0.5) * SPREAD_STEP * rhythm.variety;
    exact += base * spread;
    start = Math.max(start + 1, Math.round(exact));
  }
  const samples = starts.map((from, index) => {
    const end = Math.min(totalFrames, starts[index + 1] ?? totalFrames);
    const shift =
      (seeded(rhythm.seed, `pose-${index}`) - 0.5) * 2 * POSE_SHIFT * (end - from) * rhythm.variety;
    return index === starts.length - 1 ? end : end + shift;
  });
  return { starts, samples };
};

export const nestTimeline = (
  photos: number,
  timing: NestTiming,
  rhythm: NestRhythm,
  motion: NestMotion,
  fps: number,
): NestTimeline => {
  const count = nestPhotoCount(photos);
  const zoom = Math.max(1, timing.zoomSec * fps);
  const hold = timing.holdSec * fps;
  const zooms = factors(count - 1, rhythm, 'zoom', SPREAD_ZOOM);
  const holds = factors(Math.max(1, count - 2), rhythm, 'hold', SPREAD_HOLD);
  const carry = Math.min(0.9, Math.max(0, rhythm.carry));
  const slowLink =
    rhythm.slow && rhythm.slow.extra > 0 && count - 1 - rhythm.slow.fromEnd >= 0
      ? count - 1 - rhythm.slow.fromEnd
      : null;
  const links: NestLink[] = [];
  let at = timing.firstHoldSec * fps;
  let end = 0;
  for (let to = 1; to < count; to += 1) {
    const stretch = to - 1 === slowLink ? 1 + (rhythm.slow?.extra ?? 0) : 1;
    const length = zoom * (zooms[to - 1] ?? 1) * stretch;
    const start = Math.round(at);
    const frames = Math.max(1, Math.round(length));
    links.push({ to, start, frames });
    end = Math.max(end, start + frames);
    at += length * (1 - carry) + hold * (holds[to - 1] ?? 1);
  }
  const totalFrames = Math.max(1, end + Math.round(timing.endHoldSec * fps));
  return {
    links,
    slowLink,
    totalFrames,
    poses: motion.posesPerSec === null ? null : posesOf(totalFrames, rhythm, motion.posesPerSec, fps),
  };
};

/** The pose on screen at `frame` (binary search over the pose starts). */
const poseIndex = (frame: number, starts: readonly number[]): number => {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((starts[middle] ?? 0) <= frame) low = middle;
    else high = middle - 1;
  }
  return low;
};

export const nestStateAt = (
  frame: number,
  timeline: NestTimeline,
  frameBlend: boolean,
  fps: number,
): NestState => {
  const poses = timeline.poses;
  if (!poses) return { time: frame, blendTime: null, pose: frame };
  const pose = poseIndex(frame, poses.starts);
  const time = poses.samples[pose] ?? frame;
  // One 30 fps frame of blend (two at 60 fps), on the frames where a new pose appears.
  const blendFrames = Math.max(1, Math.round(fps / 30));
  const posing = frameBlend && pose > 0 && frame - (poses.starts[pose] ?? 0) < blendFrames;
  return { time, blendTime: posing ? (poses.samples[pose - 1] ?? null) : null, pose };
};

/**
 * The camera's place in the chain at `time`: the sum of every link's progress. `progressOf`
 * turns a link's share of its time (0..1) into its progress (the speed curve; may leave 0..1).
 */
export const positionAt = (
  time: number,
  timeline: NestTimeline,
  progressOf: (share: number, link: number) => number,
): number =>
  timeline.links.reduce((position, link, index) => {
    const share = (time - link.start) / link.frames;
    if (share <= 0) return position;
    return position + (share >= 1 ? 1 : progressOf(share, index));
  }, 0);

/** Which zoom a position is in (`to`: the photo it lands on) and how far along it (unclamped). */
export const linkAt = (position: number, photos: number): { readonly to: number; readonly local: number } => {
  const last = nestPhotoCount(photos) - 1;
  const to = Math.min(last, Math.max(1, Math.floor(position) + 1));
  return { to, local: position - (to - 1) };
};

/**
 * The slow-motion zoom's curve: the template's curve drawn towards an even glide (it drops to
 * its slow speed at once and keeps it, as in references/6/ref-d), more so the slower it is.
 */
export const slowGlide = (eased: number, share: number, extra: number): number => {
  const weight = Math.min(1, Math.max(0, extra));
  return eased * (1 - weight) + share * weight;
};
