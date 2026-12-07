// Geometry of the on-frame text editor (pure). Everything is in composition pixels: the player
// shows the frame scaled, the editor divides pointer moves by that scale first.
import { TEXT_SIZE_RANGE, type Insets, type TextPosition } from '@vgen/shared';

export interface StageBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface StageSize {
  readonly width: number;
  readonly height: number;
}

/** Snap lines shown while dragging (x of a vertical one, y of a horizontal one). */
export interface StageGuides {
  readonly v: number | null;
  readonly h: number | null;
}

export const NO_GUIDES: StageGuides = { v: null, h: null };

/** How close an edge or centre must come to snap. */
export const SNAP_PX = 12;
/** A layer keeps this much inside the frame, so it can always be grabbed again. */
const GRAB_PX = 40;
const MIN_WIDTH_PX = 120;
const MAX_WIDTH_RATIO = 1.3;

const round = (value: number): number => Math.round(value * 100) / 100;
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** A drag of a layer: its row (the positioned, full-width element) and its visible box at the start. */
export interface StageDragStart {
  readonly frame: StageSize;
  readonly safe: Insets;
  readonly row: StageBox;
  readonly box: StageBox;
  readonly anchor: TextPosition['anchor'];
}

/** Snaps `edge` to the first target within reach: the shift to apply and the line to show. */
const snapTo = (
  candidates: readonly { readonly edge: number; readonly target: number }[],
): { readonly shift: number; readonly line: number | null } => {
  const hit = candidates.find(({ edge, target }) => Math.abs(edge - target) < SNAP_PX);
  return hit ? { shift: hit.target - hit.edge, line: hit.target } : { shift: 0, line: null };
};

/**
 * Moves a layer by `dx`, `dy`: its visible box snaps to the frame's centre and to the safe zone
 * edges (`snap` off, e.g. Alt held: free), and the row stays grabbable.
 */
export const moveLayer = (
  start: StageDragStart,
  dx: number,
  dy: number,
  snap: boolean,
): { readonly patch: Pick<TextPosition, 'x' | 'y'>; readonly guides: StageGuides } => {
  const { frame, safe, row, box } = start;
  let left = row.left + dx;
  let top = row.top + dy;
  let guides: StageGuides = NO_GUIDES;
  if (snap) {
    const boxLeft = left + (box.left - row.left);
    const boxTop = top + (box.top - row.top);
    const vertical = snapTo([
      { edge: boxLeft + box.width / 2, target: frame.width / 2 },
      ...(safe.left > 0 ? [{ edge: boxLeft, target: safe.left }] : []),
      ...(safe.right > 0 ? [{ edge: boxLeft + box.width, target: frame.width - safe.right }] : []),
    ]);
    const horizontal = snapTo([
      { edge: boxTop + box.height / 2, target: frame.height / 2 },
      ...(safe.bottom > 0 ? [{ edge: boxTop + box.height, target: frame.height - safe.bottom }] : []),
      ...(safe.top > 0 ? [{ edge: boxTop, target: safe.top }] : []),
    ]);
    left += vertical.shift;
    top += horizontal.shift;
    guides = { v: vertical.line, h: horizontal.line };
  }
  left = clamp(left, GRAB_PX - row.width, frame.width - GRAB_PX);
  top = clamp(top, GRAB_PX - row.height, frame.height - GRAB_PX);
  const anchorY = start.anchor === 'bottom' ? top + row.height : top;
  return {
    patch: { x: round((left / frame.width) * 100), y: round((anchorY / frame.height) * 100) },
    guides,
  };
};

/** Handles: the left or right edge changes the width, the corner scales the text with it. */
export type StageHandle = 'w' | 'e' | 'corner';

export const resizeLayer = (
  start: StageDragStart,
  handle: StageHandle,
  dx: number,
  size: number,
): { readonly position: Partial<TextPosition>; readonly size?: number } => {
  const { frame, row } = start;
  const widthOf = (value: number): number =>
    round((clamp(value, MIN_WIDTH_PX, frame.width * MAX_WIDTH_RATIO) / frame.width) * 100);
  if (handle === 'e') return { position: { w: widthOf(row.width + dx) } };
  if (handle === 'w') {
    const width = clamp(row.width - dx, MIN_WIDTH_PX, frame.width * MAX_WIDTH_RATIO);
    return {
      position: { x: round(((row.left + row.width - width) / frame.width) * 100), w: widthOf(width) },
    };
  }
  const factor = Math.max(0.2, (row.width + dx) / row.width);
  return {
    position: { w: widthOf(row.width * factor) },
    size: clamp(Math.round(size * factor), TEXT_SIZE_RANGE.min, TEXT_SIZE_RANGE.max),
  };
};

const NUDGES: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** An arrow key's move (2 px, 10 with Shift); null for other keys. */
export const nudgeLayer = (
  position: TextPosition,
  key: string,
  large: boolean,
  frame: StageSize,
): Pick<TextPosition, 'x' | 'y'> | null => {
  const direction = NUDGES[key];
  if (!direction) return null;
  const step = large ? 10 : 2;
  return {
    x: round(position.x + ((direction[0] * step) / frame.width) * 100),
    y: round(position.y + ((direction[1] * step) / frame.height) * 100),
  };
};

/** Whether a box sticks out of the frame (the render cuts it off). */
export const isOutsideFrame = (box: StageBox, frame: StageSize): boolean =>
  box.left < -2 ||
  box.top < -2 ||
  box.left + box.width > frame.width + 2 ||
  box.top + box.height > frame.height + 2;

/**
 * Where a new block of `heightPx` fits (its top, percent of the height): the first free band
 * between the safe zones, else the middle.
 */
export const freeTopPercent = (
  taken: readonly StageBox[],
  heightPx: number,
  frame: StageSize,
  safe: Insets,
): number => {
  const height = (heightPx / frame.height) * 100 + 2;
  const first = Math.max(8, Math.ceil((safe.top / frame.height) * 100));
  const last = 100 - Math.max(6, Math.ceil((safe.bottom / frame.height) * 100));
  const bands = taken.map((box) => [
    (box.top / frame.height) * 100,
    ((box.top + box.height) / frame.height) * 100,
  ]);
  for (let top = first; top + height <= last; top += 1) {
    if (!bands.some(([from = 0, to = 0]) => top < to + 1 && top + height > from - 1)) return top;
  }
  return 40;
};

/** A box as CSS percentages of the frame (for an overlay of the frame's size). */
export const percentBox = (
  box: StageBox,
  frame: StageSize,
): Record<'left' | 'top' | 'width' | 'height', string> => ({
  left: `${String((box.left / frame.width) * 100)}%`,
  top: `${String((box.top / frame.height) * 100)}%`,
  width: `${String((box.width / frame.width) * 100)}%`,
  height: `${String((box.height / frame.height) * 100)}%`,
});

/** The handles of a selected layer: placement classes and titles. */
export const STAGE_HANDLES: readonly {
  readonly handle: StageHandle;
  readonly class: string;
  readonly label: string;
}[] = [
  { handle: 'w', class: 'top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize', label: 'Width (left edge)' },
  { handle: 'e', class: 'top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize', label: 'Width (right edge)' },
  { handle: 'corner', class: '-right-1.5 -bottom-1.5 cursor-nwse-resize', label: 'Size' },
];

/** Marks the on-frame editor's root: keys pressed while focus is in it are the frame's. */
export const TEXT_STAGE_ATTRIBUTE = 'data-text-stage';

/** Whether keys go into a text field (⌘Z, Escape and the like are its own there). */
export const isTextEntry = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable);

/**
 * Whether the frame's shortcuts (arrows, Enter, Delete) may take a key: nothing is focused, or the
 * editor itself is. A focused slider, toggle or select uses those keys for itself.
 */
export const isStageKeyTarget = (target: EventTarget | null): boolean =>
  target === null ||
  target === document.body ||
  (target instanceof Element && target.closest(`[${TEXT_STAGE_ATTRIBUTE}]`) !== null);
