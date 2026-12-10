import { describe, expect, it } from 'vitest';
import { gradeFilter, TABLE_STEPS, wheelTint } from './filter.js';
import { sharpenPixels, sharpenWeight } from './sharpen.js';
import { isNeutralGrade, videoGradeField, type VideoGrade } from './schema.js';

const grade = (overrides: Record<string, unknown> = {}): VideoGrade => videoGradeField().parse(overrides);
const mid = TABLE_STEPS / 2;

describe('clip grade filter', () => {
  it('is absent for a neutral grade (ungraded clips render as before)', () => {
    expect(gradeFilter(grade())).toBeNull();
    expect(gradeFilter(grade({ wheels: { shadows: { hue: 200, amount: 0 } } }))).toBeNull();
  });

  it('brightens with exposure and keeps the tables monotonic', () => {
    const filter = gradeFilter(grade({ exposure: 50, contrast: 30 }));
    expect(filter).not.toBeNull();
    for (const table of filter?.tables ?? []) {
      expect(table).toHaveLength(TABLE_STEPS + 1);
      expect(table[mid]).toBeGreaterThan(0.5);
      table.slice(1).forEach((value, index) => {
        expect(value).toBeGreaterThanOrEqual(table[index] ?? 0);
      });
    }
  });

  it('warms with temperature: more red than blue', () => {
    const [red, , blue] = gradeFilter(grade({ temperature: 60 }))?.tables ?? [[], [], []];
    expect(red[mid] ?? 0).toBeGreaterThan(blue[mid] ?? 1);
  });

  it('tints a zone towards the wheel hue without changing its overall brightness', () => {
    const tint = wheelTint({ hue: 210, amount: 100 });
    expect(tint[0] + tint[1] + tint[2]).toBeCloseTo(0);
    expect(tint[2]).toBeGreaterThan(tint[0]);
    const [red, , blue] = gradeFilter(grade({ wheels: { shadows: { hue: 210, amount: 80 } } }))?.tables ?? [
      [],
      [],
      [],
    ];
    // Shadows go blue, the white point barely moves.
    expect(blue[4] ?? 0).toBeGreaterThan(red[4] ?? 0);
    expect(Math.abs((blue[TABLE_STEPS] ?? 0) - (red[TABLE_STEPS] ?? 0))).toBeLessThan(0.01);
  });

  it('turns saturation into a colour matrix that keeps greys grey', () => {
    const matrix = gradeFilter(grade({ saturation: -100 }))?.matrix ?? [];
    // Fully desaturated: every row is the luminance weights.
    expect(matrix.slice(0, 3)).toEqual(matrix.slice(5, 8));
    expect((matrix[0] ?? 0) + (matrix[1] ?? 0) + (matrix[2] ?? 0)).toBeCloseTo(1);
  });
});

describe('clip sharpening', () => {
  /** A grey picture from its rows. */
  const sharpened = (rows: readonly (readonly number[])[], weight: number, step = 1): number[] => {
    const width = rows[0]?.length ?? 0;
    const input = new Uint8ClampedArray(rows.flat().flatMap((value) => [value, value, value, 255]));
    const output = new Uint8ClampedArray(input.length);
    sharpenPixels(input, output, width, rows.length, weight, step);
    return Array.from({ length: input.length / 4 }, (_, index) => output[index * 4] ?? -1);
  };

  it('is off at 0 and keeps flat areas, edges included', () => {
    expect(sharpenWeight(0)).toBe(0);
    const flat = [
      [90, 90, 90],
      [90, 90, 90],
    ];
    expect(sharpened(flat, sharpenWeight(80))).toEqual(flat.flat());
  });

  it('widens the step between a pixel and its neighbours', () => {
    const row = [100, 100, 120, 120];
    expect(sharpened([row], 0.5)).toEqual([100, 90, 130, 120]);
    // Neighbours two pixels away, for a clip drawn at half its size.
    expect(sharpened([row], 0.5, 2)).toEqual([90, 90, 130, 130]);
  });

  it('makes a grade non-neutral without changing its colours', () => {
    expect(isNeutralGrade(grade({ sharpen: 30 }))).toBe(false);
    expect(gradeFilter(grade({ sharpen: 30 }))).toBeNull();
  });
});
