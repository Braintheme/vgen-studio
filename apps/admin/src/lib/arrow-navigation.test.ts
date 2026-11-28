import { describe, expect, it } from 'vitest';
import { arrowStep, type ArrowKeyEvent, type ArrowKeyTarget } from './arrow-navigation';

const press = (key: string, extra: Partial<ArrowKeyEvent> = {}): ArrowKeyEvent => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  repeat: false,
  defaultPrevented: false,
  ...extra,
});

/** A target that matches the selector list when `inside` is one of its entries. */
const target = (inside: string | null = null, isContentEditable = false): ArrowKeyTarget => ({
  tagName: 'DIV',
  isContentEditable,
  closest: (selector) => (inside && selector.split(',').includes(inside) ? {} : null),
});

describe('arrowStep', () => {
  it('maps the left and right arrows to previous and next', () => {
    expect(arrowStep(press('ArrowLeft'), target())).toBe('previous');
    expect(arrowStep(press('ArrowRight'), target())).toBe('next');
    expect(arrowStep(press('ArrowRight'), null)).toBe('next');
  });

  it('ignores other keys, modifiers, held keys and handled events', () => {
    expect(arrowStep(press('ArrowUp'), target())).toBeNull();
    expect(arrowStep(press('ArrowLeft', { metaKey: true }), target())).toBeNull();
    expect(arrowStep(press('ArrowLeft', { altKey: true }), target())).toBeNull();
    expect(arrowStep(press('ArrowRight', { shiftKey: true }), target())).toBeNull();
    expect(arrowStep(press('ArrowRight', { ctrlKey: true }), target())).toBeNull();
    expect(arrowStep(press('ArrowRight', { repeat: true }), target())).toBeNull();
    expect(arrowStep(press('ArrowRight', { defaultPrevented: true }), target())).toBeNull();
  });

  it('leaves the arrows to fields, sliders, menus and dialogs', () => {
    for (const inside of [
      'input',
      'textarea',
      '[role="slider"]',
      '[role="radio"]',
      '[role="listbox"]',
      '[role="alertdialog"]',
    ]) {
      expect(arrowStep(press('ArrowRight'), target(inside))).toBeNull();
    }
    expect(arrowStep(press('ArrowLeft'), target(null, true))).toBeNull();
  });

  it('pages from a plain button, e.g. the player play button Remotion focuses', () => {
    expect(arrowStep(press('ArrowRight'), { ...target(), tagName: 'BUTTON' })).toBe('next');
  });
});
