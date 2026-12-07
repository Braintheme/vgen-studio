// A list of scenes, each a photo or a video with its own text (marketing-reel, marketing-slides).
// Isomorphic (manifests import it): zod and `@vgen/shared` only.
import {
  defaultTextStyle,
  MAX_LAYER_TEXT,
  sceneOverlaySchema,
  sceneScrim,
  sceneTextLayers,
  TEXT_LAYER_PATHS,
  textField,
  textStyleField,
  videoRangeField,
  type MediaSlot,
  type ResolvedTextLayer,
  type TextField,
  type TextStyleSettings,
  type UiFieldGroup,
} from '@vgen/shared';
import { z } from 'zod';

export const MAX_SCENES = 10;
export const SCENE_MIN_SEC = 1.5;
export const SCENE_MAX_SEC = 30;
export const SCENE_DEFAULT_SEC = 3.5;
/** Longest call to action and brand tag. */
export const MAX_CTA_TEXT = 60;
export const MAX_BRAND_TEXT = 40;

/** The slot of the scenes' files; each one's settings are an entry of `params.scenes`. */
export const SCENES_SLOT_KEY = 'scenes';
export const SCENES_FIELD = TEXT_LAYER_PATHS.scenes;

/** Scenes of a video have a length; slides (images) do not. */
export type SceneListKind = 'video' | 'stills';

export const scenesSlot = (kind: SceneListKind, description: string): MediaSlot<typeof SCENES_SLOT_KEY> => ({
  key: SCENES_SLOT_KEY,
  kind: 'visual',
  label: kind === 'video' ? 'Scenes' : 'Slides',
  required: true,
  description,
  multiple: { min: 1, max: MAX_SCENES },
  items:
    kind === 'video'
      ? { field: SCENES_FIELD, range: 'clip', length: 'durationSec' }
      : { field: SCENES_FIELD, range: 'clip' },
});

const sceneText = z
  .string()
  .max(MAX_LAYER_TEXT)
  .default('')
  .meta({ title: 'Text', widget: 'textarea', hint: 'Wrap words in *stars* to accent them.' });

/** One scene of a video (content). */
export const sceneSchema = z.object({
  text: sceneText,
  // A photo's length; a video's mirrors its fragment (`MediaSlotItems.length`, kept by the admin).
  durationSec: z
    .number()
    .min(SCENE_MIN_SEC)
    .max(SCENE_MAX_SEC)
    .default(SCENE_DEFAULT_SEC)
    .meta({ title: 'Duration', widget: 'slider', step: 0.1, unit: 's', forKind: 'image' }),
  clip: videoRangeField({
    label: 'Fragment',
    minSec: SCENE_MIN_SEC,
    maxSec: SCENE_MAX_SEC,
    defaultSec: SCENE_DEFAULT_SEC,
  }).meta({ forKind: 'video' }),
  overlay: sceneOverlaySchema,
});
export type Scene = z.output<typeof sceneSchema>;

/** One slide (content): a video gives the first frame of its fragment. */
export const slideSchema = z.object({
  text: sceneText,
  clip: videoRangeField({
    label: 'Frame (the start of the fragment)',
    minSec: SCENE_MIN_SEC,
    maxSec: SCENE_MAX_SEC,
    defaultSec: SCENE_DEFAULT_SEC,
  }).meta({
    forKind: 'video',
    hint: 'The slide shows the first frame of the fragment: drag its start to the moment you want.',
  }),
  overlay: sceneOverlaySchema,
});
export type Slide = z.output<typeof slideSchema>;

/** What both kinds of scene share: their text and its layout. */
export type SceneContent = Pick<Scene, 'text' | 'overlay'>;

const listOf = <T extends z.ZodType>(item: T, title: string) =>
  z.array(item).max(MAX_SCENES).default([]).meta({ title, widget: 'slot-items', scope: 'content' });

/** One entry per file of the scenes slot, in its order (entries past the files are ignored). */
export const scenesField = () => listOf(sceneSchema, 'Scenes');
export const slidesField = () => listOf(slideSchema, 'Slides');

const DEFAULT_SCENE: Scene = sceneSchema.parse({});

/** How many scenes the props hold: one per file (one stand-in scene while the slot is empty). */
export const sceneCount = (media: Readonly<Record<string, unknown>>): number => {
  const files = media[SCENES_SLOT_KEY];
  return Array.isArray(files) && files.length > 0 ? Math.min(files.length, MAX_SCENES) : 1;
};

/** The settings of scene `index` (its defaults when the list has no entry for it yet). */
export const sceneAt = <T extends SceneContent>(scenes: readonly T[], index: number): T | Scene =>
  scenes[index] ?? DEFAULT_SCENE;

/** What the scenes' text layers depend on (structural, for both templates). */
export interface SceneTextProps {
  readonly media: Readonly<Record<string, unknown>>;
  readonly texts: { readonly cta: TextField; readonly brand: TextField };
  readonly params: { readonly scenes: readonly SceneContent[]; readonly text: TextStyleSettings };
}

const shown = (field: TextField): string | null =>
  field.enabled && field.value.trim() !== '' ? field.value : null;

/** The text layers of scene `index`: the brand tag on every scene, the call to action on the last. */
export const sceneLayersOf = (props: SceneTextProps, index: number): readonly ResolvedTextLayer[] => {
  const scene = sceneAt(props.params.scenes, index);
  return sceneTextLayers({
    style: props.params.text,
    overlay: scene.overlay,
    text: scene.text,
    cta: index === sceneCount(props.media) - 1 ? shown(props.texts.cta) : null,
    brand: shown(props.texts.brand),
  });
};

/** The darkening under scene `index`'s text. */
export const sceneScrimOf = (props: SceneTextProps, index: number): number =>
  sceneScrim(props.params.text, sceneAt(props.params.scenes, index).overlay);

/** The call to action (last scene, per video) and the brand tag (every scene, kept in presets). */
export const sceneListTexts = () => ({
  cta: textField({ label: 'Call to action (last scene)', default: 'Link in bio', maxLength: MAX_CTA_TEXT }),
  brand: textField({
    label: 'Brand tag (every scene)',
    default: '',
    maxLength: MAX_BRAND_TEXT,
    scope: 'style',
  }),
});

/** The text style shared by the scenes. */
export const textStyleParam = () => textStyleField(defaultTextStyle());

/** Form groups of the scene list templates (the text is edited on the frame). */
export const sceneListGroups = (kind: SceneListKind): UiFieldGroup[] => [
  { id: 'scenes', label: kind === 'video' ? 'Scenes' : 'Slides', fields: [SCENES_FIELD] },
  {
    id: 'text',
    label: 'Text',
    fields: [TEXT_LAYER_PATHS.style, TEXT_LAYER_PATHS.cta, TEXT_LAYER_PATHS.brand],
  },
];

/** The shared style the scene list templates do not use (their text has its own style). */
export const SCENE_LIST_HIDDEN_STYLE = ['style.fonts', 'style.colors', 'style.radius'] as const;
