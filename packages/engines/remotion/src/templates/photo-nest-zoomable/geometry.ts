// Pure geometry of the nested zoom-out: one camera pulling back through photos that sit inside
// each other. Nothing moves on its own: a small photo stays in its spot on the next one, the
// camera just widens its view around a fixed point.
import { clamp01, ease, type EasingFn } from '../../core/motion.js';
import type { FrameRect } from '../../core/regions/detail.js';

/**
 * A photo's spot on the next one, or what the camera sees of a photo: a miniature of the whole
 * frame (same aspect), so one number (the share of the frame's width = of its height) sizes it.
 */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export const spotRect = (spot: Spot): FrameRect => ({
  x: spot.x,
  y: spot.y,
  width: spot.size,
  height: spot.size,
});

export const spotCenter = (spot: Spot): { readonly x: number; readonly y: number } => ({
  x: spot.x + spot.size / 2,
  y: spot.y + spot.size / 2,
});

/**
 * Default speed curve of the zoom, applied in log space so the pull-back feels even (measured
 * on references/6: the scale steps 1 → 0.93 → 0.78 → 0.61 → 0.40 → 0.30 → 0.25 → 0.20 → 0.18
 * follow a sine ease-in-out).
 */
export const DEFAULT_ZOOM_EASE: EasingFn = ease.inOutSine;

/**
 * The point of a photo that stays put while the camera widens from `spot` to the whole photo:
 * the spot's corners and the photo's corners line up on it.
 */
export const fixedPoint = (spot: Spot): { readonly x: number; readonly y: number } =>
  spot.size >= 1 ? { x: 0.5, y: 0.5 } : { x: spot.x / (1 - spot.size), y: spot.y / (1 - spot.size) };

/**
 * What the camera sees of photo `to` at `progress` of the zoom out of `spot` (where photo
 * `to - 1` sits): the spot itself at 0 (photo `to - 1` fills the frame), the whole photo at 1.
 * The view widens around the spot's fixed point, so everything keeps its place on the photo.
 * Curves that leave 0..1 look closer than the spot first (wind-up) or wider than the photo
 * (overshoot) before settling.
 */
export const cameraView = (progress: number, spot: Spot, zoomEase: EasingFn = DEFAULT_ZOOM_EASE): Spot =>
  viewAt(zoomEase(clamp01(progress)), spot);

/**
 * The view at an already eased `local` progress (log-linear in the view's size; may leave 0..1:
 * below 0 the camera is inside the spot, above 1 wider than the photo).
 */
export const viewAt = (local: number, spot: Spot): Spot => {
  const size = Math.exp(Math.log(spot.size) * (1 - local));
  const point = fixedPoint(spot);
  return { x: point.x * (1 - size), y: point.y * (1 - size), size };
};

/** A view of a photo expressed on the photo it sits in (`spot`: its place there). */
export const viewInParent = (view: Spot, spot: Spot): Spot => ({
  x: spot.x + view.x * spot.size,
  y: spot.y + view.y * spot.size,
  size: view.size * spot.size,
});

/** The whole photo. */
export const FULL_VIEW: Spot = { x: 0, y: 0, size: 1 };
