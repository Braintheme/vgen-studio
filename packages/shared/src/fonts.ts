import { z } from 'zod';

const ALL_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
const weightsFrom = (from: number, to: number): readonly number[] =>
  ALL_WEIGHTS.filter((weight) => weight >= from && weight <= to);
const REGULAR = [400] as const;

/**
 * Fonts every engine must ship locally (no network at render time).
 * When adding fonts prefer families with Cyrillic coverage. `weights`: the weights the files
 * provide (variable fonts: their axis range, in steps of 100).
 */
export const FONTS = [
  { id: 'inter', family: 'Inter', category: 'sans', cyrillic: true, weights: ALL_WEIGHTS },
  { id: 'manrope', family: 'Manrope', category: 'sans', cyrillic: true, weights: weightsFrom(200, 800) },
  { id: 'montserrat', family: 'Montserrat', category: 'sans', cyrillic: true, weights: ALL_WEIGHTS },
  {
    id: 'playfair-display',
    family: 'Playfair Display',
    category: 'serif',
    cyrillic: true,
    weights: weightsFrom(400, 900),
  },
  {
    id: 'unbounded',
    family: 'Unbounded',
    category: 'display',
    cyrillic: true,
    weights: weightsFrom(200, 900),
  },
  { id: 'oswald', family: 'Oswald', category: 'condensed', cyrillic: true, weights: weightsFrom(200, 700) },
  { id: 'bebas-neue', family: 'Bebas Neue', category: 'display', cyrillic: false, weights: REGULAR },
  { id: 'courgette', family: 'Courgette', category: 'script', cyrillic: false, weights: REGULAR },
  { id: 'anton', family: 'Anton', category: 'condensed', cyrillic: false, weights: REGULAR },
  { id: 'league-gothic', family: 'League Gothic', category: 'condensed', cyrillic: false, weights: REGULAR },
  {
    id: 'jetbrains-mono',
    family: 'JetBrains Mono',
    category: 'mono',
    cyrillic: true,
    weights: weightsFrom(100, 800),
  },
] as const;

export type FontDefinition = (typeof FONTS)[number];
export type FontId = FontDefinition['id'];

export const FONT_IDS = FONTS.map((font) => font.id) as [FontId, ...FontId[]];
export const FontIdSchema = z.enum(FONT_IDS);

/**
 * More families, opt-in: only templates whose font fields use `AnyFontIdSchema` offer them, so
 * the font lists of other templates stay as they are. Latin + latin-ext files, like the above.
 */
export const EXTRA_FONTS = [
  { id: 'poppins', family: 'Poppins', category: 'sans', cyrillic: false, weights: ALL_WEIGHTS },
  { id: 'dm-sans', family: 'DM Sans', category: 'sans', cyrillic: false, weights: ALL_WEIGHTS },
  { id: 'league-spartan', family: 'League Spartan', category: 'sans', cyrillic: false, weights: ALL_WEIGHTS },
  { id: 'outfit', family: 'Outfit', category: 'sans', cyrillic: false, weights: ALL_WEIGHTS },
  { id: 'rubik', family: 'Rubik', category: 'sans', cyrillic: false, weights: weightsFrom(300, 900) },
  { id: 'archivo-black', family: 'Archivo Black', category: 'display', cyrillic: false, weights: REGULAR },
  { id: 'righteous', family: 'Righteous', category: 'display', cyrillic: false, weights: REGULAR },
  {
    id: 'dm-serif-display',
    family: 'DM Serif Display',
    category: 'serif',
    cyrillic: false,
    weights: REGULAR,
  },
  { id: 'fraunces', family: 'Fraunces', category: 'serif', cyrillic: false, weights: ALL_WEIGHTS },
  { id: 'abril-fatface', family: 'Abril Fatface', category: 'serif', cyrillic: false, weights: REGULAR },
  { id: 'lora', family: 'Lora', category: 'serif', cyrillic: false, weights: weightsFrom(400, 700) },
  { id: 'caveat', family: 'Caveat', category: 'script', cyrillic: false, weights: weightsFrom(400, 700) },
  {
    id: 'dancing-script',
    family: 'Dancing Script',
    category: 'script',
    cyrillic: false,
    weights: weightsFrom(400, 700),
  },
  { id: 'pacifico', family: 'Pacifico', category: 'script', cyrillic: false, weights: REGULAR },
  { id: 'lobster', family: 'Lobster', category: 'script', cyrillic: false, weights: REGULAR },
  {
    id: 'permanent-marker',
    family: 'Permanent Marker',
    category: 'script',
    cyrillic: false,
    weights: REGULAR,
  },
] as const;

export type ExtraFontId = (typeof EXTRA_FONTS)[number]['id'];
/** Any font an engine ships: the base list plus the opt-in extras. */
export type AnyFontId = FontId | ExtraFontId;
export type AnyFontDefinition = FontDefinition | (typeof EXTRA_FONTS)[number];
export type FontCategory = AnyFontDefinition['category'];

export const ALL_FONTS: readonly AnyFontDefinition[] = [...FONTS, ...EXTRA_FONTS];
export const ANY_FONT_IDS = ALL_FONTS.map((font) => font.id) as [AnyFontId, ...AnyFontId[]];
export const AnyFontIdSchema = z.enum(ANY_FONT_IDS);

/** The weight closest to `weight` that the font has (static fonts often have just one). */
export const nearestFontWeight = (id: AnyFontId, weight: number): number => {
  const weights = ALL_FONTS.find((font) => font.id === id)?.weights ?? REGULAR;
  return weights.reduce(
    (best, candidate) => (Math.abs(candidate - weight) < Math.abs(best - weight) ? candidate : best),
    weights[0] ?? 400,
  );
};
