import { clamp01, ease, mix } from '../motion.js';
import { splitCompareNodes } from '../scene/split-compare.js';
import { defineReveal } from './types.js';

/** `split-slider` without the swings: short enough for photos that change fast. */
export const splitSweep = defineReveal({
  id: 'split-sweep',
  durationSec: 0.5,
  revealedAt: 0.5,
  label: 'Split slider',
  description: 'A divider crosses the photo once, leaving the after photo.',
  render: (input) =>
    splitCompareNodes({
      ...input,
      position: mix(1.02, -0.02, ease.inOutSine(clamp01(input.progress))),
      chrome: clamp01(Math.min(input.progress / 0.08, (1 - input.progress) / 0.1)),
    }),
});
