import { describe, expect, it } from 'vitest';
import {
  freeTopPercent,
  isOutsideFrame,
  moveLayer,
  nudgeLayer,
  resizeLayer,
  type StageDragStart,
} from './text-stage';

const frame = { width: 1080, height: 1920 };
const safe = { top: 220, right: 120, bottom: 420, left: 60 };
const start: StageDragStart = {
  frame,
  safe,
  row: { left: 100, top: 1000, width: 800, height: 200 },
  box: { left: 100, top: 1000, width: 500, height: 200 },
  anchor: 'top',
};

describe('moveLayer', () => {
  it('moves by the pointer and stores percent', () => {
    const { patch, guides } = moveLayer(start, 108, -96, false);
    expect(patch).toEqual({ x: 19.26, y: 47.08 });
    expect(guides).toEqual({ v: null, h: null });
  });

  it('snaps the box centre to the frame centre', () => {
    // Box centre at 100 + 250 + dx; the frame centre is 540: dx 185 is 5 px short.
    const { patch, guides } = moveLayer(start, 185, 0, true);
    expect(guides.v).toBe(540);
    expect(patch.x).toBeCloseTo((290 / 1080) * 100, 1);
  });

  it('snaps the box bottom to the safe zone', () => {
    // The bottom edge would sit at 1200 + dy; the zone starts at 1500.
    const { guides } = moveLayer(start, 0, 295, true);
    expect(guides.h).toBe(1500);
  });

  it('keeps the y of a bottom-anchored layer at its bottom edge', () => {
    const { patch } = moveLayer({ ...start, anchor: 'bottom' }, 0, 0, false);
    expect(patch.y).toBeCloseTo((1200 / 1920) * 100, 1);
  });

  it('keeps a layer grabbable', () => {
    expect(moveLayer(start, 5000, 5000, false).patch).toEqual({ x: 96.3, y: 97.92 });
  });
});

describe('resizeLayer', () => {
  it('widens from the right and the left edge', () => {
    expect(resizeLayer(start, 'e', 108, 60).position).toEqual({ w: 84.07 });
    expect(resizeLayer(start, 'w', -100, 60).position).toEqual({ x: 0, w: 83.33 });
  });

  it('scales the text with the corner', () => {
    expect(resizeLayer(start, 'corner', 400, 60)).toEqual({ position: { w: 111.11 }, size: 90 });
  });
});

describe('stage helpers', () => {
  it('nudges by 2 px, 10 with Shift', () => {
    const position = { x: 10, y: 50, w: 80, anchor: 'top' as const };
    expect(nudgeLayer(position, 'ArrowRight', false, frame)).toEqual({ x: 10.19, y: 50 });
    expect(nudgeLayer(position, 'ArrowUp', true, frame)).toEqual({ x: 10, y: 49.48 });
    expect(nudgeLayer(position, 'Enter', false, frame)).toBeNull();
  });

  it('tells a box outside the frame', () => {
    expect(isOutsideFrame({ left: 0, top: 0, width: 1080, height: 100 }, frame)).toBe(false);
    expect(isOutsideFrame({ left: 900, top: 0, width: 300, height: 100 }, frame)).toBe(true);
  });

  it('finds a free band for a new block', () => {
    expect(freeTopPercent([], 100, frame, safe)).toBe(12);
    const top = freeTopPercent([{ left: 0, top: 230, width: 500, height: 400 }], 100, frame, safe);
    expect(top).toBeGreaterThanOrEqual(33);
  });
});
