// How a font's files are described for loading (`fonts.ts` loads them as FontFaces).

// Unicode ranges as published by Fontsource for its latin / latin-ext subsets.
export const LATIN =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
export const LATIN_EXT =
  'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF';

export interface FontFile {
  readonly url: string;
  readonly unicodeRange: string;
  /** Real italic face; without one, `font-style: italic` is synthesized by the browser. */
  readonly style?: 'italic';
  /** A static family with several weights: this file's weight (the source's otherwise). */
  readonly weight?: string;
}

export interface FontSource {
  /** Internal family name; prefixed so system fonts can never shadow it. */
  readonly family: string;
  readonly weight: string;
  readonly fallback: string;
  readonly files: readonly FontFile[];
}

/** A variable font (weight axis 100..900), latin + latin-ext, with optional italic files. */
export const variableFont = (
  family: string,
  latin: string,
  latinExt: string,
  fallback = 'sans-serif',
  italic?: { readonly latin: string; readonly latinExt: string },
): FontSource => ({
  family,
  weight: '100 900',
  fallback,
  files: [
    { url: latin, unicodeRange: LATIN },
    { url: latinExt, unicodeRange: LATIN_EXT },
    ...(italic
      ? [
          { url: italic.latin, unicodeRange: LATIN, style: 'italic' as const },
          { url: italic.latinExt, unicodeRange: LATIN_EXT, style: 'italic' as const },
        ]
      : []),
  ],
});

/** A font with one regular face (latin + latin-ext). */
export const singleFont = (
  family: string,
  latin: string,
  latinExt: string,
  fallback = 'sans-serif',
): FontSource => ({
  family,
  weight: '400',
  fallback,
  files: [
    { url: latin, unicodeRange: LATIN },
    { url: latinExt, unicodeRange: LATIN_EXT },
  ],
});

/** A static family: its files as listed (e.g. one per weight). */
export const staticFont = (
  family: string,
  weight: string,
  fallback: string,
  files: readonly FontFile[],
): FontSource => ({ family, weight, fallback, files });
