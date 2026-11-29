import { describe, expect, it } from 'vitest';
import { defocusAt } from './focus.js';

describe('photo-nest-zoomable focus pull', () => {
  it('softens the photo around the spot when zooming out, sharp when it fills the frame', () => {
    expect(defocusAt(0, 4, false).amount).toBe(0);
    expect(defocusAt(1, 4, false).amount).toBe(0);
    const early = defocusAt(1.15, 4, false);
    expect(early.index).toBe(2);
    expect(early.amount).toBeGreaterThan(0.6);
    expect(defocusAt(1.7, 4, false).amount).toBe(0);
  });

  it('softens the small photo the camera dives into when zooming in', () => {
    // Zooming in runs the position down: from 3 (the outermost photo) towards 2.
    const early = defocusAt(2.85, 4, true);
    expect(early.index).toBe(2);
    expect(early.amount).toBeGreaterThan(0.6);
    expect(defocusAt(3, 4, true).amount).toBe(0);
    expect(defocusAt(2.2, 4, true).amount).toBe(0);
  });
});
