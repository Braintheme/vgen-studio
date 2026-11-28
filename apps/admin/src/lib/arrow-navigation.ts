/** Which way ← / → moves through a list of pages (e.g. the projects editor's Prev / Next). */
export type ArrowStep = 'previous' | 'next';

export interface ArrowKeyEvent {
  readonly key: string;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly repeat: boolean;
  readonly defaultPrevented: boolean;
}

/** The focused element, as much of it as the decision needs. */
export interface ArrowKeyTarget {
  readonly tagName: string;
  readonly isContentEditable: boolean;
  closest: (selector: string) => unknown;
}

/**
 * Elements that use the arrow keys themselves: typing, sliders, menus, dialogs. Not the preview
 * player: Remotion focuses its play button (for Space) but has no ← / → of its own.
 */
const OWNS_ARROWS = [
  'input',
  'textarea',
  'select',
  '[role="slider"]',
  '[role="radiogroup"]',
  '[role="radio"]',
  '[role="tablist"]',
  '[role="tab"]',
  '[role="menu"]',
  '[role="menuitem"]',
  '[role="listbox"]',
  '[role="option"]',
  '[role="combobox"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
].join(',');

/**
 * The step a key press asks for, or null when the page should leave it alone: another key, a
 * modifier, a held key (no racing through the list), or focus on something that owns the arrows.
 */
export const arrowStep = (event: ArrowKeyEvent, target: ArrowKeyTarget | null): ArrowStep | null => {
  const step = event.key === 'ArrowLeft' ? 'previous' : event.key === 'ArrowRight' ? 'next' : null;
  if (!step || event.defaultPrevented || event.repeat) return null;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  if (target && (target.isContentEditable || target.closest(OWNS_ARROWS) !== null)) return null;
  return step;
};
