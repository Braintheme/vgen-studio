import { describe, expect, it } from 'vitest';
import {
  clampToPhoto,
  handEnvelope,
  handOffset,
  handView,
  handWarp,
  insidePhoto,
  NO_HAND,
  turnCover,
} from './handheld.js';

describe('photo-nest-zoomable hand feel', () => {
  it('is exact wherever a photo fills the frame (seams stay put)', () => {
    for (const pose of [null, 3]) {
      for (const position of [0, 1, 2, 5]) expect(handOffset(position, 1, 1, pose)).toEqual(NO_HAND);
    }
    expect(handEnvelope(0.5)).toBe(1);
    // Fades in with zero speed: no kink when the camera passes a photo without stopping.
    expect(handEnvelope(0.01)).toBeLessThan(0.01);
    expect(handEnvelope(1.99)).toBeLessThan(0.01);
  });

  it('does nothing at 0 and moves the picture mid-zoom otherwise', () => {
    expect(handOffset(0.5, 1, 0, null)).toEqual(NO_HAND);
    const offsets = [1.5, 2.5, 3.5, 4.5].map((position) => handOffset(position, 1, 1, null));
    expect(offsets.some((offset) => Math.abs(offset.dx) > 0.005 || Math.abs(offset.dy) > 0.005)).toBe(true);
    expect(offsets.some((offset) => Math.abs(offset.rotate) > 0.1)).toBe(true);
    for (const offset of offsets) expect(Math.abs(offset.rotate)).toBeLessThanOrEqual(2.5);
  });

  it('wavers the speed but keeps both ends and the direction', () => {
    expect(handWarp(0, 2, 1, 1)).toBe(0);
    expect(handWarp(1, 2, 1, 1)).toBe(1);
    expect(handWarp(0.5, 2, 1, 0)).toBe(0.5);
    let previous = 0;
    for (let index = 1; index <= 100; index += 1) {
      const warped = handWarp(index / 100, 2, 1, 1);
      expect(warped).toBeGreaterThanOrEqual(previous);
      expect(Math.abs(warped - index / 100)).toBeLessThanOrEqual(0.06 + 1e-9);
      previous = warped;
    }
  });

  it('is deterministic for the same seed and differs between poses', () => {
    expect(handOffset(3.4, 7, 0.5, 12)).toEqual(handOffset(3.4, 7, 0.5, 12));
    expect(handOffset(3.4, 7, 0.5, 12)).not.toEqual(handOffset(3.4, 7, 0.5, 13));
  });

  it('narrows the view so a turned frame stays covered', () => {
    expect(turnCover(0, 9 / 16)).toBe(1);
    expect(turnCover(2, 9 / 16)).toBeGreaterThan(1);
    const { view, bounds } = handView({ x: 0.2, y: 0.2, size: 0.5 }, { ...NO_HAND, rotate: 2 }, 9 / 16);
    expect(view.size).toBeLessThan(0.5);
    expect(bounds.size).toBe(0.5);
    expect(view.x + view.size / 2).toBeCloseTo(bounds.x + bounds.size / 2);
  });

  it('pulls a footprint that drifted off the photo back onto it', () => {
    const bounds = { x: -0.05, y: 0.6, size: 0.5 };
    expect(insidePhoto(bounds)).toBe(false);
    const view = clampToPhoto({ x: -0.04, y: 0.61, size: 0.48 }, bounds);
    expect(view.x).toBeCloseTo(0.01);
    expect(view.y).toBeCloseTo(0.51);
  });
});
