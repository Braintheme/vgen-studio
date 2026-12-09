import { z } from 'zod';

/** Where a slider moves to: `left` = from the right edge to the left one. */
export const SLIDE_DIRECTIONS = ['left', 'right', 'up', 'down'] as const;
export type SlideDirection = (typeof SLIDE_DIRECTIONS)[number];

/** Template prop choosing where the sliding reveals (`SLIDING_REVEALS`) move to. */
export const slideDirectionField = (title = 'Direction') =>
  z
    .enum(SLIDE_DIRECTIONS)
    .default('left')
    .meta({
      title,
      widget: 'segmented',
      optionLabels: { left: 'Left', right: 'Right', up: 'Up', down: 'Down' },
      optionIcons: { left: 'arrow-left', right: 'arrow-right', up: 'arrow-up', down: 'arrow-down' },
    });
