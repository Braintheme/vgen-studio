import { describe, expect, it } from 'vitest';
import { ease } from '../motion.js';
import { curveIconId, EASING_PRESETS, easingField, easingOf } from './presets.js';

describe('easing presets', () => {
  it('keeps the curves templates used before (sine, glide)', () => {
    const sine = easingOf('sine');
    const glide = easingOf('glide');
    for (const t of [0.1, 0.3, 0.5, 0.8]) {
      expect(sine(t)).toBe(ease.inOutSine(t));
    }
    expect(glide(0.5)).toBeGreaterThan(0.5);
  });

  it('lets overshooting curves leave 0..1 and still land at 1', () => {
    const overshoot = easingOf('overshoot');
    const windUp = easingOf('anticipate');
    expect(Math.max(...[0.5, 0.6, 0.7, 0.8].map(overshoot))).toBeGreaterThan(1);
    expect(windUp(0.15)).toBeLessThan(0);
    expect(overshoot(1)).toBe(1);
    expect(windUp(0)).toBe(0);
  });

  it('draws every option as a curve icon in the form', () => {
    expect(curveIconId(EASING_PRESETS.linear)).toBe('curve:0,0,1,1');
    const icons = easingField('Curve', 'sine').meta()?.['optionIcons'] as Record<string, string>;
    expect(Object.keys(icons)).toContain('overshoot');
    expect(Object.values(icons).every((id) => id.startsWith('curve:'))).toBe(true);
  });
});
