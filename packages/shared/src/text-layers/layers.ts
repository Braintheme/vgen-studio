// Pure: which text layers a scene shows and how each one looks, from the template's text style
// (looks and places shared by every scene) and the scene's own overrides and extra blocks.
import { nearestFontWeight } from '../fonts.js';
import {
  MAX_BRAND_TEXT,
  MAX_CTA_TEXT,
  MAX_LAYER_TEXT,
  type TextBlock,
  type TextLayerStyle,
  type TextLook,
  type TextLookOverride,
  type TextPosition,
} from './schema.js';

/** The style part: shared by all scenes, kept in presets. */
export interface TextStyleSettings {
  readonly main: TextLayerStyle;
  readonly cta: TextLayerStyle;
  readonly brand: TextLayerStyle;
  /** Darkening under the text, 0..100. */
  readonly scrim: number;
}

/** A scene's own text settings (content): where its main text sits, look overrides, blocks. */
export interface SceneOverlay {
  /** The main text's place in this scene; null: the shared place. */
  readonly position: TextPosition | null;
  /** Properties of the main look that differ in this scene. */
  readonly look: TextLookOverride;
  /** This scene's darkening; null: the shared value. */
  readonly scrim: number | null;
  readonly blocks: readonly TextBlock[];
}

export const EMPTY_SCENE_OVERLAY: SceneOverlay = { position: null, look: {}, scrim: null, blocks: [] };

/** Fixed layer ids; extra blocks use their own ids (`b…`). */
export const MAIN_LAYER = 'main';
export const CTA_LAYER = 'cta';
export const BRAND_LAYER = 'brand';
export type FixedLayerId = typeof MAIN_LAYER | typeof CTA_LAYER | typeof BRAND_LAYER;

/** Longest text a layer takes. */
export const layerMaxLength = (id: string): number =>
  id === CTA_LAYER ? MAX_CTA_TEXT : id === BRAND_LAYER ? MAX_BRAND_TEXT : MAX_LAYER_TEXT;

export interface ResolvedTextLayer {
  readonly id: string;
  readonly text: string;
  readonly look: TextLook;
  readonly position: TextPosition;
}

export interface SceneTextInput {
  readonly style: TextStyleSettings;
  readonly overlay: SceneOverlay;
  /** The scene's main text. */
  readonly text: string;
  /** The call to action (the last scene only), or null. */
  readonly cta: string | null;
  /** The brand tag (every scene), or null. */
  readonly brand: string | null;
}

/** A look with an override laid over it; the weight snaps to one the font has. */
export const applyLookOverride = (look: TextLook, override: TextLookOverride): TextLook => {
  const merged = { ...look, ...override };
  return { ...merged, weight: nearestFontWeight(merged.font, merged.weight) };
};

const withWeight = (look: TextLook): TextLook => applyLookOverride(look, {});

/** The main look of a scene (the shared look with the scene's overrides). */
export const sceneMainLook = (style: TextStyleSettings, overlay: SceneOverlay): TextLook =>
  applyLookOverride(style.main.look, overlay.look);

/** Every layer of a scene in paint order (brand, main, blocks, call to action), text or not. */
export const sceneTextLayers = (input: SceneTextInput): readonly ResolvedTextLayer[] => {
  const { style, overlay } = input;
  const main = sceneMainLook(style, overlay);
  return [
    ...(input.brand === null
      ? []
      : [
          {
            id: BRAND_LAYER,
            text: input.brand,
            look: withWeight(style.brand.look),
            position: style.brand.position,
          },
        ]),
    { id: MAIN_LAYER, text: input.text, look: main, position: overlay.position ?? style.main.position },
    ...overlay.blocks.map((block) => ({
      id: block.id,
      text: block.text,
      look: applyLookOverride(main, block.look),
      position: block.position,
    })),
    ...(input.cta === null
      ? []
      : [{ id: CTA_LAYER, text: input.cta, look: withWeight(style.cta.look), position: style.cta.position }]),
  ];
};

/** The scene's darkening under the text. */
export const sceneScrim = (style: TextStyleSettings, overlay: SceneOverlay): number =>
  overlay.scrim ?? style.scrim;
