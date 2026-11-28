// Pure slide geometry of image templates (carousels): halves of a frame, a photo's place in a
// cell. Shared by compositions and asset hooks (no React), so the preview and the prepared
// photos use the same math.
import type { Size } from '@vgen/shared';

/** Design sizes are for 1080 px on the short side. */
export const unitOf = (frame: Size): number => Math.min(frame.width, frame.height) / 1080;

export const FRAMINGS = ['fill', 'fit'] as const;
export type Framing = (typeof FRAMINGS)[number];

/** Where a fill crop holds the photo: top / left, centre, bottom / right (the axis that overflows). */
export const ANCHORS = ['top', 'center', 'bottom'] as const;
export type Anchor = (typeof ANCHORS)[number];

/** Halves one above the other, or side by side. */
export const SPLITS = ['top-bottom', 'left-right'] as const;
export type Split = (typeof SPLITS)[number];

/** Integer pixel rectangle. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SlideCells {
  /** Top or left half. */
  readonly first: Rect;
  /** Bottom or right half. */
  readonly second: Rect;
  /** Centre of the seam between the halves: the palette sits there, along the seam. */
  readonly seam: { readonly x: number; readonly y: number };
}

/**
 * The frame cut into two halves of the same size (one above the other, or side by side),
 * `gap` pixels apart. An odd remainder goes to the gap, so both photos of a pair are drawn at
 * the same size.
 */
export const slideCells = (frame: Size, gap: number, split: Split): SlideCells => {
  const space = Math.max(0, Math.round(gap));
  if (split === 'left-right') {
    const cellWidth = Math.floor((frame.width - space) / 2);
    const rightX = frame.width - cellWidth;
    return {
      first: { x: 0, y: 0, width: cellWidth, height: frame.height },
      second: { x: rightX, y: 0, width: cellWidth, height: frame.height },
      seam: { x: (cellWidth + rightX) / 2, y: frame.height / 2 },
    };
  }
  const cellHeight = Math.floor((frame.height - space) / 2);
  const bottomY = frame.height - cellHeight;
  return {
    first: { x: 0, y: 0, width: frame.width, height: cellHeight },
    second: { x: 0, y: bottomY, width: frame.width, height: cellHeight },
    seam: { x: frame.width / 2, y: (cellHeight + bottomY) / 2 },
  };
};

/**
 * Where a photo is drawn inside a cell (cell coordinates, whole pixels). `fill` covers the cell,
 * cropping what sticks out on the one axis that overflows, held by the anchor (`top` = top or
 * left edge, `bottom` = bottom or right edge); `fit` shows the whole photo, centred.
 */
export const placePhoto = (photo: Size, cell: Size, framing: Framing, anchor: Anchor): Rect => {
  const scaleX = cell.width / photo.width;
  const scaleY = cell.height / photo.height;
  const scale = framing === 'fill' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const fit = (value: number, limit: number): number =>
    framing === 'fill' ? Math.max(limit, Math.round(value)) : Math.min(limit, Math.round(value));
  const width = fit(photo.width * scale, cell.width);
  const height = fit(photo.height * scale, cell.height);
  const offset = (free: number): number =>
    framing === 'fit' || anchor === 'center' ? Math.round(free / 2) : anchor === 'top' ? 0 : free;
  return { x: offset(cell.width - width), y: offset(cell.height - height), width, height };
};
