// Named cubic-bezier curves a template can offer for a move (isomorphic: usable from
// manifests). Each preset's id doubles as the admin's curve icon
// (`curve:x1,y1,x2,y2`), so the form shows the shape of every option.
import { z } from 'zod';
import { cubicBezier, type EasingFn } from '../motion.js';

export type Bezier = readonly [x1: number, y1: number, x2: number, y2: number];

export const EASING_PRESETS = {
  sine: [0.37, 0, 0.63, 1],
  // A phone pinch: the fingers speed up fast, let go, and the momentum glides out (fitted to
  // a t·e^(-6t) velocity profile).
  pinch: [0.2, 0.1, 0.25, 1],
  glide: [0.3, 0.55, 0.45, 1],
  // Lingers: a third of the time on the first 8 % (time to look at the photo), then speeds up
  // and lands fast (references/6/ref-d: arrive, linger, leave).
  linger: [0.5, 0, 0.75, 0.5],
  smooth: [0.65, 0, 0.35, 1],
  snap: [0.16, 1, 0.3, 1],
  accelerate: [0.55, 0, 1, 0.45],
  anticipate: [0.68, -0.6, 0.32, 1.6],
  overshoot: [0.34, 1.56, 0.64, 1],
  linear: [0, 0, 1, 1],
} as const satisfies Record<string, Bezier>;

export type EasingPreset = keyof typeof EASING_PRESETS;

export const EASING_IDS = Object.keys(EASING_PRESETS) as EasingPreset[];
export type EasingId = EasingPreset;

const LABELS: Readonly<Record<EasingId, string>> = {
  sine: 'Sine',
  pinch: 'Pinch',
  glide: 'Glide',
  linger: 'Linger',
  smooth: 'Smooth',
  snap: 'Snap',
  accelerate: 'Speed up',
  anticipate: 'Wind-up',
  overshoot: 'Overshoot',
  linear: 'Linear',
};

/** The admin's icon id of a curve (drawn from its control points). */
export const curveIconId = (bezier: Bezier): string => `curve:${bezier.join(',')}`;

/** A choice of curve, shown as tiles with the curve's shape. */
export const easingField = (title: string, defaultId: EasingId, hint?: string) =>
  z
    .enum(EASING_IDS as [EasingId, ...EasingId[]])
    .default(defaultId)
    .meta({
      title,
      widget: 'segmented',
      optionLabels: LABELS,
      optionIcons: Object.fromEntries(EASING_IDS.map((id) => [id, curveIconId(EASING_PRESETS[id])])),
      ...(hint ? { hint } : {}),
    });

/** The easing function of a preset. */
export const easingOf = (id: EasingId): EasingFn => {
  const [x1, y1, x2, y2] = EASING_PRESETS[id];
  return cubicBezier(x1, y1, x2, y2);
};
