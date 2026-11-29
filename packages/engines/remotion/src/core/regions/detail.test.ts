import { describe, expect, it } from 'vitest';
import { coverCrop, detailGrid, lumaOf, regionDetail } from './detail.js';

describe('regions/detail', () => {
  it('cover-crops a landscape photo into a portrait frame around its centre', () => {
    expect(coverCrop(4000, 3000, 0.75)).toEqual({ sx: 875, sy: 0, sw: 2250, sh: 3000 });
    expect(coverCrop(3000, 4000, 4 / 3)).toEqual({ sx: 0, sy: 875, sw: 3000, sh: 2250 });
  });

  it('reads Rec. 709 luma from RGBA', () => {
    const [white, black] = lumaOf([255, 255, 255, 255, 0, 0, 0, 255]);
    expect(white).toBeCloseTo(1);
    expect(black).toBe(0);
  });

  it('scores a textured half above a flat one', () => {
    // 4×2: left half flat grey, right half a checker.
    const luma = [0.5, 0.5, 0, 1, 0.5, 0.5, 1, 0];
    const grid = detailGrid(luma, 4, 2);
    const left = regionDetail(grid, { x: 0, y: 0, width: 0.25, height: 1 });
    const right = regionDetail(grid, { x: 0.5, y: 0, width: 0.5, height: 1 });
    expect(left).toBe(0);
    expect(right).toBeGreaterThan(0.5);
  });

  it('always measures at least one sample', () => {
    const grid = detailGrid([0, 1, 0, 1], 2, 2);
    expect(regionDetail(grid, { x: 0.1, y: 0.1, width: 0.01, height: 0.01 })).toBeGreaterThan(0);
  });
});
