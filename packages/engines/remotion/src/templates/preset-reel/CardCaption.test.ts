import { describe, expect, it } from 'vitest';
import { INSTANT_CARD_CAPTION, INSTANT_CARD_NO_CAPTION } from '../../core/primitives/InstantCard.js';
import { captionDepth } from './CardCaption.js';

describe('preset-reel card caption depth', () => {
  it('keeps the original strip with all three lines', () => {
    expect(captionDepth({ title: true, specs: true, footer: true })).toBe(INSTANT_CARD_CAPTION);
  });

  it('shrinks to a thin border without texts', () => {
    expect(captionDepth({ title: false, specs: false, footer: false })).toBe(INSTANT_CARD_NO_CAPTION);
  });

  it('grows with each line', () => {
    const one = captionDepth({ title: true, specs: false, footer: false });
    const two = captionDepth({ title: true, specs: true, footer: false });
    expect(one).toBeGreaterThan(INSTANT_CARD_NO_CAPTION);
    expect(two).toBeGreaterThan(one);
    expect(INSTANT_CARD_CAPTION).toBeGreaterThanOrEqual(two);
  });
});

describe('preset-reel card border', () => {
  it('sets the strip without texts, and leaves the caption with texts as it is', () => {
    const none = { title: false, specs: false, footer: false };
    const all = { title: true, specs: true, footer: true };
    expect(captionDepth(none, 0)).toBe(0);
    expect(captionDepth(none, 2)).toBe(2 * INSTANT_CARD_NO_CAPTION);
    expect(captionDepth(all, 0)).toBe(INSTANT_CARD_CAPTION);
  });
});
