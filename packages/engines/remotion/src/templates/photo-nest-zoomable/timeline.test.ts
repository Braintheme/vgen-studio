import { describe, expect, it } from 'vitest';
import { easingOf } from '../../core/easing/presets.js';
import { cameraView, fixedPoint, viewInParent } from './geometry.js';
import { nestSpots, REFERENCE_PATTERN, spotSize } from './spots.js';
import { linkAt, nestStateAt, nestTimeline, positionAt, slowGlide, type NestTimeline } from './timeline.js';

const TIMING = { firstHoldSec: 0.1, zoomSec: 1, holdSec: 0.2, endHoldSec: 0.5 };
const EVEN = { variety: 0, carry: 0, seed: 1, slow: null };
const UNEVEN = { variety: 1, carry: 0, seed: 1, slow: null };
const STEPPED = { posesPerSec: 10, frameBlend: true };
const SMOOTH = { posesPerSec: null, frameBlend: true };
const AREA = { x: 0.05, y: 0.05, width: 0.9, height: 0.9 };
const linear = (share: number): number => share;
const positionOf = (frame: number, timeline: NestTimeline): number =>
  positionAt(nestStateAt(frame, timeline, false, 30).time, timeline, linear);

describe('photo-nest-zoomable timeline', () => {
  it('matches the reference rhythm when even: a link every 1.2 s, ~7.5 s for seven photos', () => {
    const timeline = nestTimeline(7, TIMING, EVEN, STEPPED, 30);
    expect(timeline.links.map((link) => link.start)).toEqual([3, 39, 75, 111, 147, 183]);
    // The reference is 228 frames.
    expect(timeline.totalFrames).toBe(228);
  });

  it('needs at least two photos', () => {
    expect(nestTimeline(0, TIMING, EVEN, STEPPED, 30).links).toHaveLength(1);
  });

  it('holds the first photo full frame, then steps on threes with a blended first frame', () => {
    const timeline = nestTimeline(3, TIMING, EVEN, STEPPED, 30);
    expect(positionOf(0, timeline)).toBe(0);
    const first = nestStateAt(3, timeline, true, 30);
    expect(positionAt(first.time, timeline, linear)).toBeCloseTo(1 / 10);
    expect(first.blendTime).not.toBeNull();
    expect(nestStateAt(4, timeline, true, 30).time).toBe(first.time);
    expect(nestStateAt(4, timeline, true, 30).blendTime).toBeNull();
    expect(nestStateAt(3, timeline, false, 30).blendTime).toBeNull();
    // Landed and holding on photo 1, then the next zoom.
    expect(positionOf(35, timeline)).toBe(1);
    expect(positionOf(39, timeline)).toBeGreaterThan(1);
    expect(linkAt(positionOf(40, timeline), 3).to).toBe(2);
  });

  it('moves every frame when smooth', () => {
    const timeline = nestTimeline(2, TIMING, EVEN, SMOOTH, 30);
    expect(timeline.poses).toBeNull();
    expect(positionOf(11, timeline)).toBeGreaterThan(positionOf(10, timeline));
  });

  it('varies zoom lengths, pauses and steps when uneven, keeping the total length', () => {
    const even = nestTimeline(7, TIMING, EVEN, STEPPED, 30);
    const uneven = nestTimeline(7, TIMING, UNEVEN, STEPPED, 30);
    expect(Math.abs(uneven.totalFrames - even.totalFrames)).toBeLessThanOrEqual(1);
    expect(new Set(uneven.links.map((link) => link.frames)).size).toBeGreaterThan(1);
    const steps = (uneven.poses?.starts ?? [])
      .slice(1)
      .map((start, index) => start - (uneven.poses?.starts[index] ?? 0));
    expect(new Set(steps).size).toBeGreaterThan(1);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(1);
    // Steps never go backwards, and the video ends on the last photo.
    const positions = Array.from({ length: uneven.totalFrames }, (_, frame) => positionOf(frame, uneven));
    positions.slice(1).forEach((position, index) => {
      expect(position).toBeGreaterThanOrEqual(positions[index] ?? 0);
    });
    expect(positions.at(-1)).toBe(6);
  });

  it('keeps moving through the photos when the next zoom starts early', () => {
    const carried = nestTimeline(4, TIMING, { ...EVEN, carry: 0.5 }, SMOOTH, 30);
    const [first, second] = carried.links;
    expect((second?.start ?? 0) - (first?.start ?? 0)).toBe(15 + 6);
    // Passing photo 1 without stopping.
    const near = Array.from({ length: 30 }, (_, index) => positionOf(20 + index, carried));
    near.slice(1).forEach((position, index) => {
      expect(position).toBeGreaterThan(near[index] ?? 0);
    });
    expect(Math.min(...near)).toBeLessThan(1);
    expect(Math.max(...near)).toBeGreaterThan(1);
  });

  it('stretches one zoom near the end into an even slow-motion glide', () => {
    const slow = nestTimeline(5, TIMING, { ...EVEN, slow: { extra: 2, fromEnd: 2 } }, STEPPED, 30);
    expect(slow.slowLink).toBe(2);
    expect(slow.links.map((link) => link.frames)).toEqual([30, 30, 90, 30]);
    expect(slow.totalFrames).toBe(nestTimeline(5, TIMING, EVEN, STEPPED, 30).totalFrames + 60);
    expect(nestTimeline(5, TIMING, { ...EVEN, slow: { extra: 1, fromEnd: 1 } }, STEPPED, 30).slowLink).toBe(
      3,
    );
    expect(slowGlide(0.1, 0.3, 1)).toBe(0.3);
    expect(slowGlide(0.1, 0.3, 0)).toBe(0.1);
  });

  it('finds the zoom a position is in', () => {
    expect(linkAt(0, 4)).toEqual({ to: 1, local: 0 });
    expect(linkAt(1, 4)).toEqual({ to: 2, local: 0 });
    expect(linkAt(2.5, 4)).toEqual({ to: 3, local: 0.5 });
    expect(linkAt(3, 4)).toEqual({ to: 3, local: 1 });
    expect(linkAt(-0.1, 4).local).toBeCloseTo(-0.1);
  });
});

describe('photo-nest-zoomable geometry', () => {
  const spot = { x: 0.1, y: 0.11, size: 0.18 };

  it('starts on the spot (the previous photo fills the frame) and ends on the whole photo', () => {
    const start = cameraView(0, spot);
    expect(start.x).toBeCloseTo(spot.x);
    expect(start.y).toBeCloseTo(spot.y);
    expect(start.size).toBeCloseTo(spot.size);
    const end = cameraView(1, spot);
    expect(end.x).toBeCloseTo(0);
    expect(end.y).toBeCloseTo(0);
    expect(end.size).toBeCloseTo(1);
  });

  it('keeps the small photo in place: one fixed point, no drift', () => {
    const point = fixedPoint(spot);
    for (const t of [0.2, 0.5, 0.8]) {
      const view = cameraView(t, spot);
      // The fixed point is at the same place of the frame in every view.
      expect((point.x - view.x) / view.size).toBeCloseTo(point.x);
      expect((point.y - view.y) / view.size).toBeCloseTo(point.y);
    }
  });

  it('pulls back further than the photo with an overshooting curve, and expresses it on the parent', () => {
    const wide = cameraView(0.7, spot, easingOf('overshoot'));
    expect(wide.size).toBeGreaterThan(1);
    const parent = { x: 0.5, y: 0.5, size: 0.2 };
    const onParent = viewInParent(wide, parent);
    expect(onParent.size).toBeCloseTo(wide.size * 0.2);
    expect(onParent.x).toBeCloseTo(0.5 + wide.x * 0.2);
  });
});

describe('photo-nest-zoomable spots', () => {
  const base = { count: 7, size: 0.14, shrinkAlongChain: false, seed: 1, area: AREA, grids: [] };

  it('follows the reference pattern', () => {
    const spots = nestSpots({ ...base, placement: 'pattern' });
    const first = REFERENCE_PATTERN[0];
    expect(spots[1]?.x).toBeCloseTo((first?.x ?? 0) - 0.07);
    expect(spots).toHaveLength(7);
  });

  it('keeps spots inside the area', () => {
    for (const placement of ['pattern', 'random'] as const) {
      for (const spot of nestSpots({ ...base, placement, seed: 7 })) {
        expect(spot.x).toBeGreaterThanOrEqual(AREA.x - 1e-9);
        expect(spot.x + spot.size).toBeLessThanOrEqual(AREA.x + AREA.width + 1e-9);
        expect(spot.y + spot.size).toBeLessThanOrEqual(AREA.y + AREA.height + 1e-9);
      }
    }
  });

  it('shuffles with the seed, deterministically, never twice in the same place', () => {
    const a = nestSpots({ ...base, placement: 'random', seed: 3 });
    expect(nestSpots({ ...base, placement: 'random', seed: 3 })).toEqual(a);
    expect(nestSpots({ ...base, placement: 'random', seed: 4 })).not.toEqual(a);
    for (let index = 2; index < a.length; index += 1) {
      const p = a[index - 1];
      const q = a[index];
      if (!p || !q) continue;
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.1);
    }
  });

  it('picks the calmest area of the photo', () => {
    // A 10×10 map that is busy everywhere but the bottom-right corner.
    const values = Array.from({ length: 100 }, (_, index) => (index % 10 >= 7 && index >= 70 ? 0 : 0.3));
    const grid = { cols: 10, rows: 10, values };
    const spots = nestSpots({ ...base, count: 2, placement: 'auto', grids: [null, grid] });
    expect(spots[1]?.x).toBeGreaterThan(0.6);
    expect(spots[1]?.y).toBeGreaterThan(0.6);
  });

  it('shrinks along the chain on request', () => {
    expect(spotSize({ ...base, shrinkAlongChain: true }, 1)).toBeCloseTo(0.182);
    expect(spotSize({ ...base, shrinkAlongChain: true }, 6)).toBeCloseTo(0.1008);
  });
});
