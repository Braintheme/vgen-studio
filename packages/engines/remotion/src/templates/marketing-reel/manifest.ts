import { defineTemplate, FORMATS, PRODUCT_PATH, productField } from '@vgen/shared';
import { z } from 'zod';
import {
  SCENE_LIST_HIDDEN_STYLE,
  SCENES_SLOT_KEY,
  sceneAt,
  sceneCount,
  sceneListGroups,
  sceneListTexts,
  scenesField,
  scenesSlot,
  textStyleParam,
  type Scene,
} from '../../core/scene-list/fields.js';
import { sceneTimeline, settledFrame, type SceneTimeline } from '../../core/scene-list/timeline.js';

/**
 * A promo reel (ported from marketing-studio): photos and clips one after another with a
 * crossfade, photos pushing in slowly, each scene with its own text edited on the frame, a brand
 * tag on every scene and a call to action on the last, over a looping music track.
 */
export const marketingReelTemplate = defineTemplate({
  id: 'marketing-reel',
  engine: 'remotion',
  version: '1.1.0',
  name: 'Marketing Reel',
  thumbnailUrl: '/template-previews/marketing-reel.jpg',
  description:
    'Photos and clips with a crossfade, each with its own text placed on the frame, a brand tag and a call to action.',
  mediaSlots: [scenesSlot('video', 'Photos and videos in the order they play (up to 10)')],
  // The length follows the scenes; this field is hidden.
  duration: { default: 10, min: 1, max: 300 },
  texts: sceneListTexts(),
  params: {
    scenes: scenesField(),
    text: textStyleParam(),
    product: productField(),
    photoPush: z
      .boolean()
      .default(true)
      .meta({ title: 'Photos push in slowly', widget: 'switch', scope: 'style' }),
  },
  defaults: {
    format: '9:16',
    music: { fadeInSec: 0.5, fadeOutSec: 1 },
    style: { colors: { background: '#000000' } },
  },
  ui: {
    // The product has its own bar above the settings.
    hiddenFields: ['durationSec', PRODUCT_PATH, ...SCENE_LIST_HIDDEN_STYLE],
    groups: [...sceneListGroups('video'), { id: 'motion', label: 'Motion', fields: ['params.photoPush'] }],
  },
  resolveMetadata: (props) => ({
    ...FORMATS[props.format],
    fps: props.fps,
    durationInFrames: timelineOf(props).totalFrames,
  }),
  posterFrame: (props) => settledFrame(timelineOf(props), 0, props.fps),
  itemFrame: (props, slotKey, index) =>
    slotKey === SCENES_SLOT_KEY ? settledFrame(timelineOf(props), index, props.fps) : 0,
});

export type MarketingReelProps = z.output<typeof marketingReelTemplate.schema>;

/** What the timeline depends on (structural, so the manifest can use it before its own type exists). */
interface TimelineProps {
  readonly fps: number;
  readonly media: Readonly<Record<string, unknown>>;
  readonly params: { readonly scenes: readonly Scene[] };
}

/** One span per scene (a scene's length: a photo's own, a video's fragment, mirrored). */
export const timelineOf = (props: TimelineProps): SceneTimeline =>
  sceneTimeline({
    fps: props.fps,
    durationsSec: Array.from(
      { length: sceneCount(props.media) },
      (_, index) => sceneAt(props.params.scenes, index).durationSec,
    ),
  });
