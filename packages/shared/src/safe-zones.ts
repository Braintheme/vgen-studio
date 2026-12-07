// Areas of a frame that social apps cover with their UI (status bar, captions, buttons).
// Pure data and maths: the engines lay text out of them, the admin draws them over previews.

export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export type SafeZoneShape = 'tall' | 'portrait' | 'square' | 'landscape';

/**
 * Safe-area insets as fractions of the frame. Tall vertical video (9:16) has the heaviest
 * overlays: status / top bar above, caption + action buttons below / right.
 */
export const SAFE_ZONE_FRACTIONS: Readonly<Record<SafeZoneShape, Insets>> = {
  tall: { top: 0.11, right: 0.08, bottom: 0.2, left: 0.06 },
  portrait: { top: 0.07, right: 0.06, bottom: 0.11, left: 0.06 },
  square: { top: 0.06, right: 0.06, bottom: 0.08, left: 0.06 },
  landscape: { top: 0.07, right: 0.05, bottom: 0.09, left: 0.05 },
};

/** Which inset set a frame of this size uses. */
export const safeZoneShape = (width: number, height: number): SafeZoneShape => {
  const ratio = width / height;
  if (ratio > 1.05) return 'landscape';
  if (ratio >= 0.95) return 'square';
  return ratio < 0.7 ? 'tall' : 'portrait';
};

/** Safe-area insets of a frame, in its pixels. */
export const safeZoneInsets = (width: number, height: number): Insets => {
  const fractions = SAFE_ZONE_FRACTIONS[safeZoneShape(width, height)];
  return {
    top: fractions.top * height,
    right: fractions.right * width,
    bottom: fractions.bottom * height,
    left: fractions.left * width,
  };
};
