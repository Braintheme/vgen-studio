// Pure slide geometry, shared by the composition and the asset hook (no React).
import type { Size } from '@vgen/shared';
import type { Rect } from '../../core/slides/geometry.js';

export {
  ANCHORS,
  FRAMINGS,
  placePhoto,
  slideCells,
  SPLITS,
  type Anchor,
  type Framing,
  type Rect,
  type SlideCells,
  type Split,
} from '../../core/slides/geometry.js';

/** Share of the photo hidden by `fill` (0 when the proportions match). */
export const cropShare = (photo: Size, cell: Size): number => {
  const photoRatio = photo.width / photo.height;
  const cellRatio = cell.width / cell.height;
  return 1 - Math.min(photoRatio, cellRatio) / Math.max(photoRatio, cellRatio);
};

/** Where a label sits inside its half. */
export const LABEL_POSITIONS = ['top', 'center', 'bottom'] as const;
export type LabelPosition = (typeof LABEL_POSITIONS)[number];

/** Average glyph width of a bold font in ems: enough to find the area behind a label. */
const GLYPH_EM = 0.62;

/** One text of a label block (the label, the caption under it), sizes in pixels. */
export interface TextPart {
  readonly text: string;
  readonly size: number;
  /** Multiple of the size. */
  readonly lineHeight: number;
  /** Em. */
  readonly letterSpacing: number;
}

export interface BlockPlacement {
  /** Space between the parts, edge distance of top / bottom blocks (pixels). */
  readonly gap: number;
  readonly offset: number;
  readonly position: LabelPosition;
}

/**
 * The area a label block (its texts stacked, centred) covers inside its cell, in cell
 * coordinates, estimated from the texts: the auto contrast measures the photo there. Top /
 * bottom blocks keep `offset` from the edge.
 */
export const labelBox = (cell: Size, parts: readonly TextPart[], placement: BlockPlacement): Rect => {
  const sizes = parts.map((part) => {
    const lines = part.text.split('\n');
    const longest = lines.reduce((length, line) => Math.max(length, line.trim().length), 1);
    return {
      width: longest * part.size * (GLYPH_EM + part.letterSpacing),
      height: lines.length * part.size * part.lineHeight,
    };
  });
  const gaps = Math.max(0, parts.length - 1) * placement.gap;
  const height = Math.min(
    cell.height,
    sizes.reduce((sum, size) => sum + size.height, gaps),
  );
  const width = Math.min(cell.width, Math.max(0, ...sizes.map((size) => size.width)));
  const y =
    placement.position === 'top'
      ? placement.offset
      : placement.position === 'bottom'
        ? cell.height - placement.offset - height
        : (cell.height - height) / 2;
  return {
    x: Math.round((cell.width - width) / 2),
    y: Math.round(Math.min(cell.height - height, Math.max(0, y))),
    width: Math.round(width),
    height: Math.round(height),
  };
};
