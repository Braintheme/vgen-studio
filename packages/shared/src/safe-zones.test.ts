import { describe, expect, it } from 'vitest';
import { FORMATS } from './formats.js';
import { safeZoneInsets, safeZoneShape } from './safe-zones.js';

describe('safe zones', () => {
  it('picks the inset set by aspect ratio', () => {
    expect(safeZoneShape(FORMATS['9:16'].width, FORMATS['9:16'].height)).toBe('tall');
    expect(safeZoneShape(FORMATS['4:5'].width, FORMATS['4:5'].height)).toBe('portrait');
    expect(safeZoneShape(FORMATS['3:4'].width, FORMATS['3:4'].height)).toBe('portrait');
    expect(safeZoneShape(FORMATS['1:1'].width, FORMATS['1:1'].height)).toBe('square');
    expect(safeZoneShape(FORMATS['16:9'].width, FORMATS['16:9'].height)).toBe('landscape');
    expect(safeZoneShape(FORMATS['4:3'].width, FORMATS['4:3'].height)).toBe('landscape');
  });

  it('keeps the numbers templates were laid out with (9:16)', () => {
    const insets = safeZoneInsets(1080, 1920);
    expect(insets.top).toBeCloseTo(211.2);
    expect(insets.right).toBeCloseTo(86.4);
    expect(insets.bottom).toBeCloseTo(384);
    expect(insets.left).toBeCloseTo(64.8);
  });
});
