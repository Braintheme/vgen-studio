import { defineReveal } from './types.js';

/** No transition: the after photo replaces the before one at once. */
export const cut = defineReveal({
  id: 'cut',
  durationSec: 0,
  revealedAt: 1,
  label: 'None (cut)',
  description: 'No transition: the after photo replaces the before one at once.',
  render: ({ progress }) => [{ kind: 'photo', source: progress >= 1 ? 'after' : 'before' }],
});
