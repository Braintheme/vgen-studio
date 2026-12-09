import type { Layout } from '../layout.js';
import { clamp01 } from '../motion.js';
import { placeAt } from '../placement.js';
import type { SlideDirection } from './direction.js';
import type { SceneNode } from './spec.js';

export interface SplitCompareInput {
  /** Share of the frame still showing "before": 1 = all "before", 0 = all "after". */
  readonly position: number;
  /** 0..1 visibility of the divider, handle and labels. */
  readonly chrome: number;
  readonly layout: Layout;
  readonly accent: string;
  readonly beforeLabel: string | null;
  readonly afterLabel: string | null;
  /** Where the divider moves as "after" takes over (default `left`: "after" is on its right). */
  readonly direction?: SlideDirection;
}

/** The part of the frame showing "after", clipped at the divider. */
const afterClip = (direction: SlideDirection, at: number, size: number): string => {
  const px = (value: number): string => `${value.toFixed(2)}px`;
  switch (direction) {
    case 'left':
      return `inset(0 0 0 ${px(at)})`;
    case 'right':
      return `inset(0 ${px(size - at)} 0 0)`;
    case 'up':
      return `inset(${px(at)} 0 0 0)`;
    case 'down':
      return `inset(0 0 ${px(size - at)} 0)`;
  }
};

/**
 * Before and after on the two sides of a glowing divider with a handle and side labels (a divider
 * that moves vertically has no labels).
 */
export const splitCompareNodes = ({
  position,
  chrome,
  layout,
  accent,
  beforeLabel,
  afterLabel,
  direction = 'left',
}: SplitCompareInput): SceneNode[] => {
  const { unit, width, height, safe } = layout;
  const vertical = direction === 'up' || direction === 'down';
  const size = vertical ? height : width;
  const share = clamp01(position);
  // The divider, along its axis.
  const at = (direction === 'left' || direction === 'up' ? share : 1 - share) * size;
  const labelTop = safe.top + 24 * unit;
  // Labels fade out when their side gets too narrow to hold them.
  const leftRoom = clamp01((at - 260 * unit) / (120 * unit));
  const rightRoom = clamp01((width - at - 260 * unit) / (120 * unit));
  const left = { x: at - 28 * unit, align: 'end' as const, opacity: leftRoom };
  const right = { x: at + 28 * unit, opacity: rightRoom };
  const beforeSide = direction === 'right' ? right : left;
  const afterSide = direction === 'right' ? left : right;

  const nodes: SceneNode[] = [
    { kind: 'photo', source: 'before' },
    { kind: 'photo', source: 'after', style: { clipPath: afterClip(direction, at, size) } },
  ];
  if (chrome <= 0) {
    return nodes;
  }
  const chromeNodes: SceneNode[] = [
    {
      kind: 'box',
      style: {
        // Follows the slider: transforms only (see core/placement.ts).
        ...(vertical
          ? { ...placeAt(0, at - 2 * unit), right: 0, height: 4 * unit }
          : { ...placeAt(at - 2 * unit, 0), bottom: 0, width: 4 * unit }),
        background: 'rgba(255,255,255,0.95)',
        boxShadow: `0 0 ${24 * unit}px rgba(255,255,255,0.65), 0 0 ${60 * unit}px ${accent}`,
      },
    },
    {
      kind: 'handle',
      ...(vertical ? { x: width / 2, y: at, vertical: true } : { x: at, y: height / 2 }),
      size: 92 * unit,
      scale: 0.6 + 0.4 * chrome,
    },
  ];
  if (beforeLabel && !vertical && beforeSide.opacity > 0) {
    chromeNodes.push({
      kind: 'label',
      side: 'before',
      text: beforeLabel,
      y: labelTop,
      ...beforeSide,
    });
  }
  if (afterLabel && !vertical && afterSide.opacity > 0) {
    chromeNodes.push({
      kind: 'label',
      side: 'after',
      text: afterLabel,
      y: labelTop,
      ...afterSide,
    });
  }
  nodes.push({ kind: 'fill', style: { opacity: chrome }, children: chromeNodes });
  return nodes;
};
