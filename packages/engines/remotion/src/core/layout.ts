// Pure layout math; the React hook lives in hooks.ts.
import { safeZoneInsets, type Insets } from '@vgen/shared';

export type { Insets };

export type Orientation = 'portrait' | 'landscape' | 'square';

export interface Layout {
  readonly width: number;
  readonly height: number;
  readonly orientation: Orientation;
  /** 1 at 1080 px on the short side; multiply design sizes by it. */
  readonly unit: number;
  /** Areas covered by social app UI (captions, buttons); keep text out of them. */
  readonly safe: Insets;
}

const orientationOf = (width: number, height: number): Orientation => {
  const ratio = width / height;
  if (ratio > 1.05) return 'landscape';
  if (ratio < 0.95) return 'portrait';
  return 'square';
};

export const computeLayout = (width: number, height: number): Layout => ({
  width,
  height,
  orientation: orientationOf(width, height),
  unit: Math.min(width, height) / 1080,
  // The same insets the admin draws over previews (`@vgen/shared` safe zones).
  safe: safeZoneInsets(width, height),
});
