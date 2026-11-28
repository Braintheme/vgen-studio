import type { MediaInfo } from '@vgen/shared';
import { describe, expect, it } from 'vitest';
import { cardSizeOf, crossLayout, type CrossParams } from './layout.js';
import { checkPhotoPairCrossMedia, slideLayout } from './prepare.js';

const FRAME = { width: 1080, height: 1440 };
const PORTRAIT = { width: 3000, height: 4000 };
const LANDSCAPE = { width: 6000, height: 4000 };

const params = (extra: Partial<CrossParams> = {}): CrossParams => ({
  background: 'halves',
  split: 'left-right',
  swap: false,
  gap: 0,
  cardSize: 0.41,
  cardShape: 'frame',
  cardGap: 0,
  ...extra,
});

const info = (width: number, height: number, index: number): MediaInfo => ({
  assetId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
  kind: 'image',
  mime: 'image/jpeg',
  width,
  height,
  durationSec: null,
});

describe('crossLayout', () => {
  it('matches the reference: halves crossed, two 3:4 cards meeting on the seam, centred', () => {
    const layout = crossLayout(FRAME, [PORTRAIT, LANDSCAPE], params());
    expect(layout.backgrounds).toEqual([
      { photo: 1, clip: { x: 0, y: 0, width: 540, height: 1440 } },
      { photo: 0, clip: { x: 540, y: 0, width: 540, height: 1440 } },
    ]);
    const [left, right] = layout.cards;
    expect(left).toEqual({ photo: 0, rect: { x: 97, y: 425, width: 443, height: 590 } });
    expect(right).toEqual({ photo: 1, rect: { x: 540, y: 425, width: 443, height: 590 } });
  });

  it('swaps every photo when asked', () => {
    const layout = crossLayout(FRAME, [PORTRAIT, LANDSCAPE], params({ swap: true }));
    expect(layout.backgrounds.map((part) => part.photo)).toEqual([0, 1]);
    expect(layout.cards.map((card) => card.photo)).toEqual([1, 0]);
  });

  it('stacks the cards on a horizontal seam for halves one above the other', () => {
    const layout = crossLayout(FRAME, [PORTRAIT, PORTRAIT], params({ split: 'top-bottom', cardGap: 20 }));
    const [top, bottom] = layout.cards;
    expect(top?.rect.y).toBe(720 - 10 - (top?.rect.height ?? 0));
    expect(bottom?.rect.y).toBe(730);
    expect(top?.rect.x).toBe(Math.round((1080 - (top?.rect.width ?? 0)) / 2));
  });

  it('shrinks both cards together so they stay inside the frame', () => {
    const layout = crossLayout(FRAME, [PORTRAIT, PORTRAIT], params({ cardSize: 0.9, cardShape: 'square' }));
    for (const card of layout.cards) {
      expect(card.rect.x).toBeGreaterThanOrEqual(0);
      expect(card.rect.x + card.rect.width).toBeLessThanOrEqual(1080);
      expect(card.rect.width).toBe(540);
    }
  });

  it('puts one photo over the other with the single background', () => {
    const layout = crossLayout(
      FRAME,
      [LANDSCAPE, PORTRAIT],
      params({ background: 'single', cardSize: 0.6, cardShape: 'photo' }),
    );
    expect(layout.backgrounds).toEqual([{ photo: 1, clip: { x: 0, y: 0, width: 1080, height: 1440 } }]);
    expect(layout.cards).toEqual([{ photo: 0, rect: { x: 216, y: 504, width: 648, height: 432 } }]);
  });
});

describe('cardSizeOf', () => {
  it('keeps the shape inside the frame scaled by the size', () => {
    expect(cardSizeOf(FRAME, 0.5, 'square', PORTRAIT)).toEqual({ width: 540, height: 540 });
    expect(cardSizeOf(FRAME, 0.5, 'portrait', PORTRAIT)).toEqual({ width: 540, height: 675 });
  });
});

describe('slideLayout', () => {
  it('scales design pixels and reads the size as a percentage', () => {
    const layout = slideLayout({ width: 2160, height: 2880 }, [PORTRAIT, PORTRAIT], {
      ...params(),
      cardSize: 41,
      cardGap: 10,
    });
    const [left, right] = layout.cards;
    expect((right?.rect.x ?? 0) - ((left?.rect.x ?? 0) + (left?.rect.width ?? 0))).toBe(20);
  });
});

describe('checkPhotoPairCrossMedia', () => {
  it('warns about an unpaired photo and small photos', () => {
    const warnings = checkPhotoPairCrossMedia({
      photos: [info(4000, 3000, 1), info(800, 600, 2), info(4000, 3000, 3)],
    });
    expect(warnings.map((warning) => warning.code)).toEqual(['UNPAIRED_PHOTO', 'LOW_RESOLUTION']);
  });

  it('accepts pairs of different proportions', () => {
    expect(checkPhotoPairCrossMedia({ photos: [info(4000, 3000, 1), info(3000, 4000, 2)] })).toEqual([]);
  });
});
