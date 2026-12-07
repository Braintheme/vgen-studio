// Pure styling of a text layer: look -> CSS (the same in the player and the render).
import { inkOn, type TextLook, type TextPosition } from '@vgen/shared';
import type { CSSProperties } from 'react';
import { withAlpha } from '../color.js';

/** CSS of one layer: the full-width row, the plate box, the text and its `*accent*` runs. */
export interface TextLayerStyles {
  readonly row: CSSProperties;
  readonly box: CSSProperties;
  readonly text: CSSProperties;
  readonly accent: CSSProperties;
}

const px = (value: number): string => `${value.toFixed(2)}px`;

/** A soft drop shadow growing with `strength` (0..100), sized for the frame. */
const shadowOf = (strength: number, unit: number): string | undefined => {
  if (strength <= 0) return undefined;
  const offset = (strength * 0.05 + 1) * unit;
  const blur = (strength * 0.3 + 2) * unit;
  const alpha = Math.min(0.95, strength / 100 + 0.1);
  return `0 ${px(offset)} ${px(blur)} rgba(0,0,0,${alpha.toFixed(2)})`;
};

const accentStyle = (look: TextLook): CSSProperties => {
  if (look.accentMode === 'marker') {
    return {
      background: look.accentColor,
      color: inkOn(look.accentColor),
      padding: '0.02em 0.14em',
      borderRadius: '0.12em',
      WebkitBoxDecorationBreak: 'clone',
      boxDecorationBreak: 'clone',
      WebkitTextStroke: 0,
      textShadow: 'none',
    };
  }
  if (look.accentMode === 'underline') {
    return {
      color: look.color,
      textDecorationLine: 'underline',
      textDecorationColor: look.accentColor,
      textDecorationThickness: '0.09em',
      textUnderlineOffset: '0.14em',
    };
  }
  return { color: look.accentColor };
};

/**
 * Styles of a layer at a frame scale `unit` (1 at 1080 px on the short side). `family` is the
 * CSS font-family of `look.font` (the engine's loaded face).
 */
export const textLayerStyles = (look: TextLook, unit: number, family: string): TextLayerStyles => {
  const plate = withAlpha(look.plateColor, look.plateOpacity / 100);
  const padding = look.padding * unit;
  const box: CSSProperties = {
    display: 'inline-block',
    maxWidth: '100%',
    boxSizing: 'border-box',
    textAlign: look.align,
    ...(look.plate === 'box' ? { background: plate, borderRadius: look.radius * unit, padding } : {}),
    ...(look.plate === 'pill'
      ? { background: plate, borderRadius: 9999, padding: `${px(padding * 0.62)} ${px(padding)}` }
      : {}),
  };
  const shadow = shadowOf(look.shadow, unit);
  const text: CSSProperties = {
    fontFamily: family,
    fontWeight: look.weight,
    fontSize: look.size * unit,
    lineHeight: look.lineHeight,
    letterSpacing: look.letterSpacing * unit,
    fontStyle: look.italic ? 'italic' : 'normal',
    textTransform: look.uppercase ? 'uppercase' : 'none',
    color: look.color,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    ...(look.strokeWidth > 0
      ? {
          WebkitTextStroke: `${px(look.strokeWidth * unit)} ${look.strokeColor}`,
          paintOrder: 'stroke fill',
        }
      : {}),
    ...(shadow ? { textShadow: shadow } : {}),
    // One plate per line: the inline background is cut at every line break.
    ...(look.plate === 'lines'
      ? {
          background: plate,
          padding: `0.08em ${px(padding)}`,
          borderRadius: look.radius * unit,
          WebkitBoxDecorationBreak: 'clone',
          boxDecorationBreak: 'clone',
        }
      : {}),
  };
  return { row: { width: '100%', textAlign: look.align }, box, text, accent: accentStyle(look) };
};

/** Where a layer's box sits, in frame pixels: its left edge, the anchor's y and its width. */
export interface TextBoxPlacement {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  /** The box hangs above `y` (anchor `bottom`): shift it up by its own height. */
  readonly hangsAbove: boolean;
}

export const textBoxPlacement = (
  position: TextPosition,
  width: number,
  height: number,
): TextBoxPlacement => ({
  x: (position.x / 100) * width,
  y: (position.y / 100) * height,
  width: (position.w / 100) * width,
  hangsAbove: position.anchor === 'bottom',
});

/** The darkening gradient under the text: a little at the top, most at the bottom. */
export const scrimBackground = (strength: number): string | null => {
  if (strength <= 0) return null;
  const alpha = strength / 100;
  return `linear-gradient(180deg,rgba(0,0,0,${(alpha * 0.42).toFixed(3)}) 0%,rgba(0,0,0,0) 30%,rgba(0,0,0,0) 44%,rgba(0,0,0,${alpha.toFixed(3)}) 100%)`;
};
