// Pure geometry of a cross collage slide, shared by the composition and the asset hook (no React).
import type { Size } from '@vgen/shared';
import { slideCells, type Rect, type Split } from '../../core/slides/geometry.js';

/**
 * `halves`: the frame cut in two, each half shows one photo, the cards on top show them the other
 * way round (the reference). `single`: one photo fills the frame, the other is one card on it.
 */
export const BACKGROUNDS = ['halves', 'single'] as const;
export type Background = (typeof BACKGROUNDS)[number];

/** Card proportions: the frame's, square, 4:5 portrait, or the photo's own. */
export const CARD_SHAPES = ['frame', 'square', 'portrait', 'photo'] as const;
export type CardShape = (typeof CARD_SHAPES)[number];

/** Which photo of the pair: 0 = first, 1 = second. */
export type PairIndex = 0 | 1;

export interface CrossParams {
  readonly background: Background;
  /** Halves one above the other or side by side (`halves` only). */
  readonly split: Split;
  /** Mirror which photo goes where. */
  readonly swap: boolean;
  /** Gap between the halves, output pixels. */
  readonly gap: number;
  /** Card size as a share of the frame (its box is the frame scaled by it). */
  readonly cardSize: number;
  readonly cardShape: CardShape;
  /** Gap between the two cards, output pixels (`halves` only). */
  readonly cardGap: number;
}

export interface BackgroundPart {
  readonly photo: PairIndex;
  /** The part of the frame it shows; the photo itself covers the whole frame under it. */
  readonly clip: Rect;
}

export interface CardPart {
  readonly photo: PairIndex;
  readonly rect: Rect;
}

export interface CrossLayout {
  readonly backgrounds: readonly BackgroundPart[];
  readonly cards: readonly CardPart[];
}

const ratioOf = (shape: CardShape, frame: Size, photo: Size): number => {
  switch (shape) {
    case 'square':
      return 1;
    case 'portrait':
      return 4 / 5;
    case 'photo':
      return photo.width / photo.height;
    case 'frame':
      return frame.width / frame.height;
  }
};

/** A card's size: the largest of its proportions inside the frame scaled by `size`. */
export const cardSizeOf = (frame: Size, size: number, shape: CardShape, photo: Size): Size => {
  const box = { width: frame.width * size, height: frame.height * size };
  const ratio = ratioOf(shape, frame, photo);
  return ratio > box.width / box.height
    ? { width: box.width, height: box.width / ratio }
    : { width: box.height * ratio, height: box.height };
};

const round = (size: Size): Size => ({
  width: Math.max(1, Math.round(size.width)),
  height: Math.max(1, Math.round(size.height)),
});

/**
 * Where everything sits on a slide, from the two photos' sizes (whole output pixels).
 *
 * `halves`, not swapped (the reference): the first half (left / top) shows the second photo, the
 * other half the first; the first card (left / top) shows the first photo, the other card the
 * second. The cards meet on the halves' seam (`cardGap` apart) and are centred across it; both
 * shrink together if they would leave the frame.
 */
export const crossLayout = (frame: Size, photos: readonly [Size, Size], params: CrossParams): CrossLayout => {
  const [a, b]: [PairIndex, PairIndex] = params.swap ? [1, 0] : [0, 1];
  const whole: Rect = { x: 0, y: 0, width: frame.width, height: frame.height };

  if (params.background === 'single') {
    const card = round(cardSizeOf(frame, params.cardSize, params.cardShape, photos[a]));
    const width = Math.min(card.width, frame.width);
    const height = Math.min(card.height, frame.height);
    return {
      backgrounds: [{ photo: b, clip: whole }],
      cards: [
        {
          photo: a,
          rect: {
            x: Math.round((frame.width - width) / 2),
            y: Math.round((frame.height - height) / 2),
            width,
            height,
          },
        },
      ],
    };
  }

  const cells = slideCells(frame, params.gap, params.split);
  const columns = params.split === 'left-right';
  const half = Math.max(0, params.cardGap) / 2;
  const sizes = [photos[a], photos[b]].map((photo) =>
    cardSizeOf(frame, params.cardSize, params.cardShape, photo),
  );
  // Room on each side of the seam (along the split) and across the frame.
  const along = (columns ? cells.seam.x : cells.seam.y) - half;
  const alongOther = (columns ? frame.width - cells.seam.x : frame.height - cells.seam.y) - half;
  const across = columns ? frame.height : frame.width;
  const [first, second] = sizes as [Size, Size];
  const lengths = columns ? [first.width, second.width] : [first.height, second.height];
  const depths = columns ? [first.height, second.height] : [first.width, second.width];
  const shrink = Math.min(
    1,
    along / (lengths[0] as number),
    alongOther / (lengths[1] as number),
    across / Math.max(...depths),
  );
  const [one, two] = [first, second].map((size) =>
    round({ width: size.width * shrink, height: size.height * shrink }),
  ) as [Size, Size];
  const seam = columns ? cells.seam.x : cells.seam.y;
  const place = (size: Size, before: boolean): Rect => {
    if (columns) {
      return {
        x: before ? Math.round(seam - half - size.width) : Math.round(seam + half),
        y: Math.round((frame.height - size.height) / 2),
        ...size,
      };
    }
    return {
      x: Math.round((frame.width - size.width) / 2),
      y: before ? Math.round(seam - half - size.height) : Math.round(seam + half),
      ...size,
    };
  };
  return {
    backgrounds: [
      { photo: b, clip: cells.first },
      { photo: a, clip: cells.second },
    ],
    cards: [
      { photo: a, rect: place(one, true) },
      { photo: b, rect: place(two, false) },
    ],
  };
};
