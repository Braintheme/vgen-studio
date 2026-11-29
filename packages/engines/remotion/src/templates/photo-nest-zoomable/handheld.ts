// "Hand feel" of the zoom (pure, seeded): a person pinching photos out doesn't pull back along a
// ruler. The picture drifts a little (often upwards with the fingers), turns a degree or two and
// the speed wavers. Everything fades to zero (with zero speed) whenever a photo fills the frame,
// so the photos still meet exactly at the seams, even when the camera passes them without
// stopping.
import { noise2D } from '@remotion/noise';
import { bell, clamp01 } from '../../core/motion.js';
import { seeded } from '../../core/random.js';
import type { Spot } from './geometry.js';

/** At full hand feel: the largest drift (share of the view), turn (degrees) and speed waver. */
const MAX_DRIFT = 0.08;
const MAX_TURN_DEG = 2.5;
const MAX_WARP = 0.06;
/** Stop-motion poses are laid by hand: each one lands a little off (share of the view). */
const MAX_POSE_JITTER = 0.006;
/** How fast the wander changes over one zoom (noise cycles per zoom). */
const WANDER = 1.3;
/** Share of a zoom over which the hand eases in after a photo and out before the next one. */
const EDGE = 0.25;

export interface HandOffset {
  /** Drift of the picture as shares of the view (positive = right / down on screen). */
  readonly dx: number;
  readonly dy: number;
  /** Turn of the picture, degrees. */
  readonly rotate: number;
}

export const NO_HAND: HandOffset = { dx: 0, dy: 0, rotate: 0 };

const smoothstep = (value: number): number => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

/** 0 (with zero slope) where a photo fills the frame, 1 through most of each zoom. */
export const handEnvelope = (position: number): number => {
  const local = position - Math.floor(position);
  return smoothstep(local / EDGE) * smoothstep((1 - local) / EDGE);
};

/**
 * The speed's waver: a link's share of its time, moved a little ahead or behind. Exact at both
 * ends of the zoom and still moving forward.
 */
export const handWarp = (share: number, link: number, seed: number, amount: number): number => {
  const t = clamp01(share);
  if (t <= 0 || t >= 1 || amount <= 0) return t;
  return clamp01(
    t + MAX_WARP * bell(t) * clamp01(amount) * noise2D(`${seed}-w`, link * 3.31, t * WANDER * 1.4),
  );
};

/**
 * The hand's offsets at camera `position` (see timeline.ts). `amount` is 0..1 (0 = exact);
 * `pose` (stop-motion) adds a small per-pose misplacement, like frames laid by hand.
 */
export const handOffset = (
  position: number,
  seed: number,
  amount: number,
  pose: number | null,
): HandOffset => {
  const envelope = handEnvelope(position) * clamp01(amount);
  if (envelope <= 0) return NO_HAND;
  const link = Math.floor(position);
  const at = (position - link) * WANDER;
  // A lean per zoom (slightly favouring upwards), plus the wander around it.
  const leanX = (seeded(seed, `hand-lean-x-${link}`) - 0.5) * 0.8;
  const leanY = (seeded(seed, `hand-lean-y-${link}`) - 0.65) * 0.8;
  const wanderX = noise2D(`${seed}-x`, link * 7.13, at);
  const wanderY = noise2D(`${seed}-y`, link * 7.13, at);
  const jitter = (axis: string): number =>
    pose === null ? 0 : (seeded(seed, `hand-pose-${axis}-${pose}`) - 0.5) * 2 * MAX_POSE_JITTER;
  return {
    dx: ((MAX_DRIFT * (leanX + wanderX)) / 2 + jitter('x')) * envelope,
    dy: ((MAX_DRIFT * (leanY + wanderY)) / 2 + jitter('y')) * envelope,
    rotate: MAX_TURN_DEG * envelope * noise2D(`${seed}-r`, link * 5.77, at * 0.9),
  };
};

/**
 * How much bigger a frame-shaped view must be to stay covered when the picture turns by
 * `rotate` degrees (the turned frame's bounding box), for a frame of `aspect` (w / h).
 */
export const turnCover = (rotate: number, aspect: number): number => {
  const theta = (Math.abs(rotate) * Math.PI) / 180;
  const long = Math.max(aspect, 1 / aspect);
  return Math.cos(theta) + long * Math.sin(theta);
};

/**
 * The camera view moved by the hand: drifted by (dx, dy) of its size and narrowed so the turned
 * frame stays covered. `bounds` = the view's footprint once turned (to check it stays on the
 * photo).
 */
export const handView = (
  view: Spot,
  hand: HandOffset,
  aspect: number,
): { readonly view: Spot; readonly bounds: Spot } => {
  const cover = turnCover(hand.rotate, aspect);
  const cx = view.x + view.size / 2 + hand.dx * view.size;
  const cy = view.y + view.size / 2 + hand.dy * view.size;
  const size = view.size / cover;
  return {
    view: { x: cx - size / 2, y: cy - size / 2, size },
    bounds: { x: cx - view.size / 2, y: cy - view.size / 2, size: view.size },
  };
};

/** Whether a footprint stays on its photo (0..1 both ways). */
export const insidePhoto = (bounds: Spot): boolean =>
  bounds.x >= -1e-6 &&
  bounds.y >= -1e-6 &&
  bounds.x + bounds.size <= 1 + 1e-6 &&
  bounds.y + bounds.size <= 1 + 1e-6;

/** Moves a footprint (and its view) back onto the photo; used when there is no photo around it. */
export const clampToPhoto = (view: Spot, bounds: Spot): Spot => {
  const size = Math.min(1, bounds.size);
  const shiftX = Math.min(0, 1 - (bounds.x + size)) - Math.min(0, bounds.x);
  const shiftY = Math.min(0, 1 - (bounds.y + size)) - Math.min(0, bounds.y);
  return { x: view.x + shiftX, y: view.y + shiftY, size: view.size };
};
