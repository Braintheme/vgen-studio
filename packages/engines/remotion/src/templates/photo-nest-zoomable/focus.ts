// Pure "focus pull" of the nested zoom: the photo the camera is arriving at starts soft, as if the
// lens were still finding it, and sharpens over the first part of the zoom (references/6/ref-b).
import { clamp01 } from '../../core/motion.js';
import { linkAt } from './timeline.js';

/** Blur at full strength, as a share of the frame's width. */
export const MAX_DEFOCUS = 0.015;
/** Share of a zoom it takes to go soft (the lens starts hunting) and to come back into focus. */
const SOFTEN = 0.08;
const SHARPEN = 0.6;

const smoothstep = (value: number): number => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

export interface Defocus {
  /** The photo (nest order) that is out of focus. */
  readonly index: number;
  /** 0 (sharp) .. 1 (full blur). */
  readonly amount: number;
}

/**
 * The arriving photo at camera `position` and how soft it is: zooming out, the photo around the
 * spot (`to`); zooming in, the small photo the camera dives into (`to - 1`). Sharp whenever a
 * photo fills the frame.
 */
export const defocusAt = (position: number, photos: number, zoomIn: boolean): Defocus => {
  const { to, local } = linkAt(position, photos);
  const progress = zoomIn ? 1 - local : local;
  const index = zoomIn ? to - 1 : to;
  if (progress <= 0 || progress >= 1) return { index, amount: 0 };
  return { index, amount: smoothstep(progress / SOFTEN) * (1 - smoothstep(progress / SHARPEN)) };
};
