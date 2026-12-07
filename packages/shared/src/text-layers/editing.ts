// Pure edits of text layers, as the on-frame editor makes them: every function takes the whole
// document and returns a new one (unchanged parts are the same objects).
import { nearestFontWeight } from '../fonts.js';
import { inkOn } from './color.js';
import {
  applyLookOverride,
  BRAND_LAYER,
  CTA_LAYER,
  MAIN_LAYER,
  sceneMainLook,
  type SceneOverlay,
  type TextStyleSettings,
} from './layers.js';
import { lookPreset, type LookPresetId } from './looks.js';
import {
  isTextBlockId,
  MAX_TEXT_BLOCKS,
  TEXT_LOOK_KEYS,
  type TextBlock,
  type TextLayerStyle,
  type TextLook,
  type TextLookOverride,
  type TextPosition,
} from './schema.js';

/** A scene's own settings the editor touches (the rest of the entry is kept as it is). */
export interface SceneTextEntry {
  readonly text: string;
  readonly overlay: SceneOverlay;
}

/** Everything the text editor edits, as one value. */
export interface TextLayersDocument<S extends SceneTextEntry = SceneTextEntry> {
  readonly style: TextStyleSettings;
  /** One entry per scene, in order. */
  readonly scenes: readonly S[];
  readonly cta: string;
  readonly brand: string;
}

/** The look and place a layer of a scene has (what the frame shows). */
export const layerStyleOf = (doc: TextLayersDocument, scene: number, id: string): TextLayerStyle | null => {
  const overlay = doc.scenes[scene]?.overlay;
  if (id === CTA_LAYER || id === BRAND_LAYER) {
    const fixed = id === CTA_LAYER ? doc.style.cta : doc.style.brand;
    return { look: applyLookOverride(fixed.look, {}), position: fixed.position };
  }
  if (!overlay) return null;
  const main = sceneMainLook(doc.style, overlay);
  if (id === MAIN_LAYER) return { look: main, position: overlay.position ?? doc.style.main.position };
  const block = overlay.blocks.find((candidate) => candidate.id === id);
  return block ? { look: applyLookOverride(main, block.look), position: block.position } : null;
};

/** The text of a layer of a scene. */
export const layerTextOf = (doc: TextLayersDocument, scene: number, id: string): string => {
  if (id === CTA_LAYER) return doc.cta;
  if (id === BRAND_LAYER) return doc.brand;
  const entry = doc.scenes[scene];
  if (!entry) return '';
  if (id === MAIN_LAYER) return entry.text;
  return entry.overlay.blocks.find((block) => block.id === id)?.text ?? '';
};

/** The properties of `look` that differ from `base`. */
export const lookDifference = (look: TextLook, base: TextLook): TextLookOverride =>
  Object.fromEntries(TEXT_LOOK_KEYS.filter((key) => look[key] !== base[key]).map((key) => [key, look[key]]));

const withoutKeys = (override: TextLookOverride, keys: readonly string[]): TextLookOverride =>
  Object.fromEntries(Object.entries(override).filter(([key]) => !keys.includes(key)));

/** A patch with the weight snapped to one the (new) font has. */
const snapWeight = (look: TextLook, patch: Partial<TextLook>): Partial<TextLook> =>
  patch.font === undefined && patch.weight === undefined
    ? patch
    : { ...patch, weight: nearestFontWeight(patch.font ?? look.font, patch.weight ?? look.weight) };

const updateScene = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  update: (entry: S) => S,
): TextLayersDocument<S> => ({
  ...doc,
  scenes: doc.scenes.map((entry, index) => (index === scene ? update(entry) : entry)),
});

const updateOverlay = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  update: (overlay: SceneOverlay) => SceneOverlay,
): TextLayersDocument<S> =>
  updateScene(doc, scene, (entry) => ({ ...entry, overlay: update(entry.overlay) }));

const updateBlock = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  id: string,
  update: (block: TextBlock) => TextBlock,
): TextLayersDocument<S> =>
  updateOverlay(doc, scene, (overlay) => ({
    ...overlay,
    blocks: overlay.blocks.map((block) => (block.id === id ? update(block) : block)),
  }));

/** Sets the text of a layer (the call to action and the brand tag are one for all scenes). */
export const setLayerText = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  id: string,
  text: string,
): TextLayersDocument<S> => {
  if (id === CTA_LAYER) return { ...doc, cta: text };
  if (id === BRAND_LAYER) return { ...doc, brand: text };
  if (id === MAIN_LAYER) return updateScene(doc, scene, (entry) => ({ ...entry, text }));
  return updateBlock(doc, scene, id, (block) => ({ ...block, text }));
};

/**
 * Changes how a layer looks. The call to action and the brand tag look the same everywhere; the
 * main text changes in every scene when `everywhere` (scenes' own values of those properties are
 * dropped), else in this scene only; a block changes on its own.
 */
export const patchLayerLook = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  id: string,
  patch: Partial<TextLook>,
  everywhere: boolean,
): TextLayersDocument<S> => {
  const current = layerStyleOf(doc, scene, id);
  if (!current) return doc;
  const change = snapWeight(current.look, patch);
  if (id === CTA_LAYER || id === BRAND_LAYER) {
    const key = id === CTA_LAYER ? 'cta' : 'brand';
    const fixed = doc.style[key];
    return { ...doc, style: { ...doc.style, [key]: { ...fixed, look: { ...fixed.look, ...change } } } };
  }
  const overlay = doc.scenes[scene]?.overlay;
  if (!overlay) return doc;
  if (id === MAIN_LAYER) {
    if (everywhere) {
      const keys = Object.keys(change);
      return {
        ...doc,
        style: { ...doc.style, main: { ...doc.style.main, look: { ...doc.style.main.look, ...change } } },
        scenes: doc.scenes.map((entry) => ({
          ...entry,
          overlay: { ...entry.overlay, look: withoutKeys(entry.overlay.look, keys) },
        })),
      };
    }
    const look = applyLookOverride(current.look, change);
    return updateOverlay(doc, scene, (value) => ({
      ...value,
      look: lookDifference(look, doc.style.main.look),
    }));
  }
  const look = applyLookOverride(current.look, change);
  const main = sceneMainLook(doc.style, overlay);
  return updateBlock(doc, scene, id, (block) => ({ ...block, look: lookDifference(look, main) }));
};

/** Moves or resizes a layer: the main text and blocks per scene, the fixed two everywhere. */
export const patchLayerPosition = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  id: string,
  patch: Partial<TextPosition>,
): TextLayersDocument<S> => {
  const current = layerStyleOf(doc, scene, id);
  if (!current) return doc;
  const position = { ...current.position, ...patch };
  if (id === CTA_LAYER || id === BRAND_LAYER) {
    const key = id === CTA_LAYER ? 'cta' : 'brand';
    return { ...doc, style: { ...doc.style, [key]: { ...doc.style[key], position } } };
  }
  if (id === MAIN_LAYER) return updateOverlay(doc, scene, (overlay) => ({ ...overlay, position }));
  return updateBlock(doc, scene, id, (block) => ({ ...block, position }));
};

/** The main text of every scene where it is in this one. */
export const samePositionEverywhere = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
): TextLayersDocument<S> => {
  const current = layerStyleOf(doc, scene, MAIN_LAYER);
  if (!current) return doc;
  return {
    ...doc,
    style: { ...doc.style, main: { ...doc.style.main, position: current.position } },
    scenes: doc.scenes.map((entry) => ({ ...entry, overlay: { ...entry.overlay, position: null } })),
  };
};

/** The darkening under the text: every scene's (scenes' own values dropped) or this one's. */
export const setSceneScrim = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  scrim: number,
  everywhere: boolean,
): TextLayersDocument<S> =>
  everywhere
    ? {
        ...doc,
        style: { ...doc.style, scrim },
        scenes: doc.scenes.map((entry) => ({ ...entry, overlay: { ...entry.overlay, scrim: null } })),
      }
    : updateOverlay(doc, scene, (overlay) => ({ ...overlay, scrim }));

/** A fresh block id (`b` + base 36). */
export const newTextBlockId = (now: number = Date.now(), random: number = Math.random()): string =>
  `b${now.toString(36)}${Math.floor(random * 36 ** 4)
    .toString(36)
    .padStart(4, '0')}`;

/**
 * Adds a block to a scene, looking like the layer `like` (the main text or a block), at
 * `position`. Null when the scene is full.
 */
export const addTextBlock = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  block: {
    readonly id: string;
    readonly text: string;
    readonly position: TextPosition;
    readonly like: string;
  },
): TextLayersDocument<S> | null => {
  const overlay = doc.scenes[scene]?.overlay;
  if (!overlay || overlay.blocks.length >= MAX_TEXT_BLOCKS || !isTextBlockId(block.id)) return null;
  const source = layerStyleOf(doc, scene, isTextBlockId(block.like) ? block.like : MAIN_LAYER);
  const main = sceneMainLook(doc.style, overlay);
  const look = source ? lookDifference(source.look, main) : {};
  return updateOverlay(doc, scene, (value) => ({
    ...value,
    blocks: [...value.blocks, { id: block.id, text: block.text, look, position: block.position }],
  }));
};

export const removeTextBlock = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  scene: number,
  id: string,
): TextLayersDocument<S> =>
  updateOverlay(doc, scene, (overlay) => ({
    ...overlay,
    blocks: overlay.blocks.filter((block) => block.id !== id),
  }));

/**
 * A ready-made look for the main text of every scene (blocks follow it: their own looks are
 * dropped) and its darkening; the accent colour stays.
 */
export const applyLookPreset = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  id: LookPresetId,
): TextLayersDocument<S> => {
  const { scrim, ...preset } = lookPreset(id, doc.style.main.look.accentColor);
  return {
    ...doc,
    style: {
      ...doc.style,
      scrim,
      main: { ...doc.style.main, look: { ...doc.style.main.look, ...preset } },
    },
    scenes: doc.scenes.map((entry) => ({
      ...entry,
      overlay: {
        ...entry.overlay,
        look: {},
        scrim: null,
        blocks: entry.overlay.blocks.map((block) => ({ ...block, look: {} })),
      },
    })),
  };
};

/** The ready-made look the main text has everywhere, if any. */
export const lookPresetOf = (doc: TextLayersDocument, ids: readonly LookPresetId[]): LookPresetId | null =>
  ids.find((id) => {
    const { scrim, ...preset } = lookPreset(id, doc.style.main.look.accentColor);
    const look = doc.style.main.look;
    return (
      scrim === doc.style.scrim &&
      (Object.keys(preset) as (keyof typeof preset)[]).every((key) => preset[key] === look[key]) &&
      doc.scenes.every(
        (entry) => Object.keys(entry.overlay.look).length === 0 && entry.overlay.scrim === null,
      )
    );
  }) ?? null;

const swapAccent = <L extends Partial<TextLook>>(look: L, previous: string, next: string): L => {
  const onPlate = look.plateColor === previous;
  return {
    ...look,
    ...(look.accentColor === previous ? { accentColor: next } : {}),
    ...(onPlate ? { plateColor: next } : {}),
    ...(onPlate && look.color === inkOn(previous) ? { color: inkOn(next) } : {}),
  };
};

/** One accent colour for the whole video: every use of `previous` (accents, plates) becomes `next`. */
export const replaceAccentColor = <S extends SceneTextEntry>(
  doc: TextLayersDocument<S>,
  previous: string,
  next: string,
): TextLayersDocument<S> => {
  const layer = (style: TextLayerStyle): TextLayerStyle => ({
    ...style,
    look: swapAccent(style.look, previous, next),
  });
  return {
    ...doc,
    style: {
      ...doc.style,
      main: layer(doc.style.main),
      cta: layer(doc.style.cta),
      brand: layer(doc.style.brand),
    },
    scenes: doc.scenes.map((entry) => ({
      ...entry,
      overlay: {
        ...entry.overlay,
        look: swapAccent(entry.overlay.look, previous, next),
        blocks: entry.overlay.blocks.map((block) => ({
          ...block,
          look: swapAccent(block.look, previous, next),
        })),
      },
    })),
  };
};
