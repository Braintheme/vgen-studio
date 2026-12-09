import { ease } from '../motion.js';
import type { SlideDirection } from '../scene/direction.js';
import { defineReveal } from './types.js';

/** The after photo's place while `offset` % of it is still outside the frame. */
const outside = (direction: SlideDirection, offset: number): string => {
  const sign = direction === 'left' || direction === 'up' ? 1 : -1;
  const by = `${(sign * offset).toFixed(3)}%`;
  return direction === 'left' || direction === 'right'
    ? `translate3d(${by}, 0, 0)`
    : `translate3d(0, ${by}, 0)`;
};

/**
 * The after photo slides in (from the right unless told otherwise) over the still before photo,
 * carried by a hard edge: a quick, decisive start that settles softly (outQuint).
 */
export const slideOver = defineReveal({
  id: 'slide-over',
  durationSec: 1.03,
  revealedAt: 0.58,
  label: 'Slide over',
  description: 'The after photo slides in from the right over the before photo.',
  render: ({ progress, direction = 'left' }) => {
    const offset = (1 - ease.outQuint(progress)) * 100;
    return [
      { kind: 'photo', source: 'before' },
      { kind: 'photo', source: 'after', style: { transform: outside(direction, offset) } },
    ];
  },
});
