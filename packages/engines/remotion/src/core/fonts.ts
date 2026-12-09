import { useEffect, useState } from 'react';
import { cancelRender, continueRender, delayRender } from 'remotion';
import type { AnyFontId } from '@vgen/shared';
import antonLatin from '@fontsource/anton/files/anton-latin-400-normal.woff2';
import antonLatinExt from '@fontsource/anton/files/anton-latin-ext-400-normal.woff2';
import bebasLatin from '@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2';
import bebasLatinExt from '@fontsource/bebas-neue/files/bebas-neue-latin-ext-400-normal.woff2';
import courgetteLatin from '@fontsource/courgette/files/courgette-latin-400-normal.woff2';
import courgetteLatinExt from '@fontsource/courgette/files/courgette-latin-ext-400-normal.woff2';
import interLatinItalic from '@fontsource-variable/inter/files/inter-latin-wght-italic.woff2';
import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2';
import interLatinExtItalic from '@fontsource-variable/inter/files/inter-latin-ext-wght-italic.woff2';
import interLatinExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2';
import jetbrainsLatinItalic from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-italic.woff2';
import jetbrainsLatin from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2';
import jetbrainsLatinExtItalic from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-ext-wght-italic.woff2';
import jetbrainsLatinExt from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-ext-wght-normal.woff2';
// Variable width (wdth 75-100): narrow it with `font-variation-settings: 'wdth' <n>`.
import leagueGothicLatin from '@fontsource-variable/league-gothic/files/league-gothic-latin-wdth-normal.woff2';
import leagueGothicLatinExt from '@fontsource-variable/league-gothic/files/league-gothic-latin-ext-wdth-normal.woff2';
import manropeLatin from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2';
import manropeLatinExt from '@fontsource-variable/manrope/files/manrope-latin-ext-wght-normal.woff2';
import montserratLatinItalic from '@fontsource-variable/montserrat/files/montserrat-latin-wght-italic.woff2';
import montserratLatin from '@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2';
import montserratLatinExtItalic from '@fontsource-variable/montserrat/files/montserrat-latin-ext-wght-italic.woff2';
import montserratLatinExt from '@fontsource-variable/montserrat/files/montserrat-latin-ext-wght-normal.woff2';
import oswaldLatin from '@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2';
import oswaldLatinExt from '@fontsource-variable/oswald/files/oswald-latin-ext-wght-normal.woff2';
import playfairLatin from '@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2';
import playfairLatinExt from '@fontsource-variable/playfair-display/files/playfair-display-latin-ext-wght-normal.woff2';
import unboundedLatin from '@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2';
import unboundedLatinExt from '@fontsource-variable/unbounded/files/unbounded-latin-ext-wght-normal.woff2';

import { EXTRA_FONT_SOURCES, EXTRA_WIDTH_FACTORS } from './fonts-extra.js';
import { LATIN, LATIN_EXT, singleFont, variableFont, type FontSource } from './font-files.js';

const FONT_SOURCES: Record<AnyFontId, FontSource> = {
  inter: variableFont('vgen-inter', interLatin, interLatinExt, 'sans-serif', {
    latin: interLatinItalic,
    latinExt: interLatinExtItalic,
  }),
  manrope: variableFont('vgen-manrope', manropeLatin, manropeLatinExt),
  montserrat: variableFont('vgen-montserrat', montserratLatin, montserratLatinExt, 'sans-serif', {
    latin: montserratLatinItalic,
    latinExt: montserratLatinExtItalic,
  }),
  'playfair-display': variableFont('vgen-playfair-display', playfairLatin, playfairLatinExt, 'serif'),
  unbounded: variableFont('vgen-unbounded', unboundedLatin, unboundedLatinExt),
  oswald: variableFont('vgen-oswald', oswaldLatin, oswaldLatinExt),
  'bebas-neue': {
    family: 'vgen-bebas-neue',
    weight: '400',
    fallback: 'sans-serif',
    files: [
      { url: bebasLatin, unicodeRange: LATIN },
      { url: bebasLatinExt, unicodeRange: LATIN_EXT },
    ],
  },
  anton: singleFont('vgen-anton', antonLatin, antonLatinExt),
  'league-gothic': singleFont('vgen-league-gothic', leagueGothicLatin, leagueGothicLatinExt),
  courgette: {
    family: 'vgen-courgette',
    weight: '400',
    fallback: 'cursive',
    files: [
      { url: courgetteLatin, unicodeRange: LATIN },
      { url: courgetteLatinExt, unicodeRange: LATIN_EXT },
    ],
  },
  'jetbrains-mono': variableFont('vgen-jetbrains-mono', jetbrainsLatin, jetbrainsLatinExt, 'monospace', {
    latin: jetbrainsLatinItalic,
    latinExt: jetbrainsLatinExtItalic,
  }),
  ...EXTRA_FONT_SOURCES,
};

/** Average glyph advance in `em` for mixed-case Latin text; used to fit text to a width. */
const WIDTH_FACTORS: Record<AnyFontId, number> = {
  inter: 0.6,
  manrope: 0.62,
  montserrat: 0.68,
  'playfair-display': 0.56,
  unbounded: 0.84,
  oswald: 0.47,
  'bebas-neue': 0.42,
  courgette: 0.52,
  anton: 0.5,
  'league-gothic': 0.36,
  'jetbrains-mono': 0.6,
  ...EXTRA_WIDTH_FACTORS,
};

/** Average glyph advance of a font in `em` for mixed-case Latin text (an estimate, no DOM). */
export const fontWidthFactor = (font: AnyFontId): number => WIDTH_FACTORS[font];

/**
 * Largest font size (<= `max`) at which the longest word of `text` still fits
 * into `maxWidth`. Keeps long words from overflowing without measuring the DOM.
 */
export const fitFontSize = (
  text: string,
  font: AnyFontId,
  maxWidth: number,
  max: number,
  min = max * 0.45,
): number => {
  const longest = text.split(/\s+/).reduce((length, word) => Math.max(length, word.length), 1);
  const fitted = maxWidth / (longest * WIDTH_FACTORS[font]);
  return Math.max(min, Math.min(max, fitted));
};

/** CSS `font-family` value for a font id. */
export const fontFamily = (id: AnyFontId): string => {
  const source = FONT_SOURCES[id];
  return `'${source.family}', ${source.fallback}`;
};

const loading = new Map<AnyFontId, Promise<void>>();

export const loadFont = (id: AnyFontId): Promise<void> => {
  const existing = loading.get(id);
  if (existing) {
    return existing;
  }
  const source = FONT_SOURCES[id];
  const promise = Promise.all(
    source.files.map(async (file) => {
      const face = new FontFace(source.family, `url(${file.url}) format('woff2')`, {
        weight: file.weight ?? source.weight,
        unicodeRange: file.unicodeRange,
        display: 'block',
        ...(file.style ? { style: file.style } : {}),
      });
      await face.load();
      document.fonts.add(face);
    }),
  ).then(() => undefined);
  loading.set(id, promise);
  return promise;
};

/**
 * Blocks rendering until the given fonts are loaded. In the browser player, later
 * font changes load in the background without blocking. Returns whether these fonts are
 * loaded (e.g. before measuring text).
 */
export const useFonts = (ids: readonly AnyFontId[]): boolean => {
  const key = [...new Set(ids)].sort().join(',');
  const [initial] = useState(() => ({ handle: delayRender(`Loading fonts: ${key}`), released: false }));
  // Which font set finished loading: a font switch in the player is "not loaded" until it is.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    // No fonts (e.g. a scene without text) is an empty key, not one empty id.
    const fonts = key === '' ? [] : (key.split(',') as AnyFontId[]);
    Promise.all(fonts.map(loadFont))
      .then(() => {
        setLoadedKey(key);
        if (!initial.released) {
          initial.released = true;
          continueRender(initial.handle);
        }
      })
      .catch((error: unknown) => {
        cancelRender(error);
      });
  }, [key, initial]);
  return loadedKey === key;
};
