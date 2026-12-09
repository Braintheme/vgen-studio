import { EDIT_FIELD_ATTRIBUTE, EDIT_SECTION_ATTRIBUTE, type EditTargetRef } from '@vgen/shared';

/** A box in CSS pixels, relative to some origin. */
export interface TargetBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Parts fainter than this (fading in or out) are passed over. */
const MIN_OPACITY = 0.05;

const SELECTOR = `[${EDIT_SECTION_ATTRIBUTE}]`;

const opacityUpTo = (element: Element, root: Element): number => {
  let opacity = 1;
  for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
    opacity *= Number(getComputedStyle(node).opacity);
  }
  return opacity;
};

/** The section and field an engine marked on `mark` (`@vgen/shared` edit-targets). */
export const editTargetOf = (mark: Element): EditTargetRef | null => {
  const section = mark.getAttribute(EDIT_SECTION_ATTRIBUTE);
  if (!section) return null;
  const field = mark.getAttribute(EDIT_FIELD_ATTRIBUTE);
  return field ? { section, field } : { section };
};

/**
 * The marked part of the frame on top at a point (viewport pixels) inside `root`, or null:
 * the nearest mark around the topmost visible element there. Elements outside `root` (the
 * page around the player) and the admin's own overlay (no mark around it) are passed over.
 */
export const markAt = (root: Element, x: number, y: number): Element | null => {
  for (const element of document.elementsFromPoint(x, y)) {
    if (!root.contains(element)) continue;
    const mark = element.closest(SELECTOR);
    if (!mark || !root.contains(mark)) continue;
    if (opacityUpTo(element, root) < MIN_OPACITY) continue;
    return mark;
  }
  return null;
};

/** The elements a mark draws with: its children with a box (through `display: contents` ones). */
const faces = (mark: Element): Element[] => {
  const found: Element[] = [];
  const collect = (element: Element): void => {
    for (const child of element.children) {
      if (getComputedStyle(child).display === 'contents') collect(child);
      else {
        const rect = child.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) found.push(child);
      }
    }
  };
  collect(mark);
  return found;
};

/**
 * Whether a mark is still on screen inside `root`: in the page, with a box, not faded out (a
 * part that left the frame while the pointer was on its pencil).
 */
export const markShown = (mark: Element, root: Element): boolean =>
  mark.isConnected &&
  root.contains(mark) &&
  opacityUpTo(mark, root) >= MIN_OPACITY &&
  faces(mark).some((face) => Number(getComputedStyle(face).opacity) >= MIN_OPACITY);

/**
 * The box a mark covers, relative to `origin` (viewport pixels): a mark has no box of its own
 * (`display: contents`), so it is the union of its children's.
 */
export const markBox = (mark: Element, origin: DOMRect): TargetBox | null => {
  const rects = faces(mark).map((face) => face.getBoundingClientRect());
  if (rects.length === 0) return null;
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  const right = Math.max(...rects.map((rect) => rect.right));
  const bottom = Math.max(...rects.map((rect) => rect.bottom));
  return { left: left - origin.left, top: top - origin.top, width: right - left, height: bottom - top };
};

/** Clips a box to `width` × `height` (a part reaching past the frame). */
export const clipBox = (box: TargetBox, width: number, height: number): TargetBox => {
  const left = Math.max(0, box.left);
  const top = Math.max(0, box.top);
  return {
    left,
    top,
    width: Math.max(0, Math.min(width, box.left + box.width) - left),
    height: Math.max(0, Math.min(height, box.top + box.height) - top),
  };
};

/** The attribute the settings form puts on each section / field, to scroll to it. */
export const FORM_SECTION_ATTRIBUTE = 'data-form-section';
export const FORM_FIELD_ATTRIBUTE = 'data-form-field';

/** Whether a form field (path) belongs to a marked field: itself or one of its parts. */
export const fieldMatches = (path: string, field: string): boolean =>
  path === field || path.startsWith(`${field}.`);
