// Ready-made text looks (from marketing-studio's presets) and the default text style.
// The manifests, `make seed` and the admin's inspector use them.
import { inkOn } from './color.js';
import type { TextLook, TextStyleDefaults } from './schema.js';

export const DEFAULT_ACCENT = '#ff7a45';

/** The main text's look properties a ready-made look sets (the rest stay as they are). */
export type LookPreset = Omit<TextLook, 'align'> & { readonly scrim: number };

export const LOOK_PRESET_IDS = ['bold', 'soft', 'minimal', 'tiktok', 'caption', 'script'] as const;
export type LookPresetId = (typeof LOOK_PRESET_IDS)[number];

export const LOOK_PRESET_LABELS: Readonly<Record<LookPresetId, string>> = {
  bold: 'Bold plate',
  soft: 'Soft card',
  minimal: 'Clean text',
  tiktok: 'TikTok',
  caption: 'Black caption',
  script: 'Handwritten',
};

const RESET = {
  italic: false,
  uppercase: false,
  letterSpacing: 0,
  strokeWidth: 0,
  strokeColor: '#000000',
  shadow: 0,
  radius: 10,
  padding: 18,
  plateColor: '#ffffff',
  plateOpacity: 100,
} as const;

/** A ready-made look of the main text (and the scene darkening that suits it). */
export const lookPreset = (id: LookPresetId, accentColor: string = DEFAULT_ACCENT): LookPreset => {
  switch (id) {
    case 'soft':
      return {
        ...RESET,
        accentColor,
        scrim: 8,
        font: 'playfair-display',
        weight: 700,
        size: 76,
        lineHeight: 1.18,
        color: '#2b211b',
        plate: 'box',
        plateColor: '#fff9f3',
        plateOpacity: 96,
        radius: 40,
        padding: 52,
        accentMode: 'underline',
      };
    case 'minimal':
      return {
        ...RESET,
        accentColor,
        scrim: 72,
        font: 'montserrat',
        weight: 800,
        size: 82,
        lineHeight: 1.14,
        letterSpacing: -1,
        color: '#ffffff',
        plate: 'none',
        shadow: 45,
        accentMode: 'color',
      };
    case 'tiktok':
      return {
        ...RESET,
        accentColor,
        scrim: 12,
        font: 'anton',
        weight: 400,
        size: 104,
        lineHeight: 1.16,
        uppercase: true,
        letterSpacing: 1,
        color: '#ffffff',
        plate: 'none',
        strokeWidth: 10,
        accentMode: 'color',
      };
    case 'caption':
      return {
        ...RESET,
        accentColor,
        scrim: 10,
        font: 'dm-sans',
        weight: 700,
        size: 62,
        lineHeight: 1.5,
        color: '#ffffff',
        plate: 'lines',
        plateColor: '#111111',
        plateOpacity: 82,
        radius: 12,
        padding: 20,
        accentMode: 'color',
      };
    case 'script':
      return {
        ...RESET,
        accentColor,
        scrim: 42,
        font: 'caveat',
        weight: 700,
        size: 112,
        lineHeight: 1.05,
        color: '#ffffff',
        plate: 'none',
        shadow: 60,
        accentMode: 'color',
      };
    case 'bold':
      return {
        ...RESET,
        accentColor,
        scrim: 22,
        font: 'poppins',
        weight: 800,
        size: 68,
        lineHeight: 1.42,
        color: '#17120f',
        plate: 'lines',
        accentMode: 'marker',
      };
  }
};

const look = (overrides: Partial<TextLook>): TextLook => {
  const { scrim: _scrim, ...bold } = lookPreset('bold');
  return { ...bold, align: 'left', ...overrides };
};

/** marketing-studio's default overlay: the bold look, an accent pill CTA, a white brand tag. */
export const defaultTextStyle = (accentColor: string = DEFAULT_ACCENT): TextStyleDefaults => ({
  main: {
    look: look({ accentColor }),
    position: { x: 6.7, y: 70, w: 80, anchor: 'bottom' },
  },
  cta: {
    look: look({
      weight: 700,
      size: 38,
      lineHeight: 1.1,
      color: inkOn(accentColor),
      plate: 'pill',
      plateColor: accentColor,
      padding: 38,
      accentColor,
      accentMode: 'color',
    }),
    position: { x: 6.7, y: 72, w: 70, anchor: 'top' },
  },
  brand: {
    look: look({
      weight: 700,
      size: 32,
      lineHeight: 1.2,
      color: '#ffffff',
      plate: 'none',
      shadow: 50,
      accentColor,
      accentMode: 'color',
    }),
    position: { x: 6.7, y: 8.9, w: 60, anchor: 'top' },
  },
  scrim: 22,
});
