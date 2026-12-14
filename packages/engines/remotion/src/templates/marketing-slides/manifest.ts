import { defineTemplate, FORMATS, PRODUCT_PATH, productField } from '@vgen/shared';
import type { z } from 'zod';
import {
  SCENE_LIST_HIDDEN_STYLE,
  SCENES_SLOT_KEY,
  sceneCount,
  sceneListGroups,
  sceneListTexts,
  scenesSlot,
  slidesField,
  textStyleParam,
} from '../../core/scene-list/fields.js';

/**
 * Promo images (ported from marketing-studio's story / post / square formats): one image per
 * scene, a photo or a frame of a clip (its fragment's first frame), with the scene's text
 * edited on the frame, the brand tag on each and the call to action on the last. A ZIP of JPEGs.
 */
export const marketingSlidesTemplate = defineTemplate({
  id: 'marketing-slides',
  engine: 'remotion',
  version: '1.1.0',
  name: 'Marketing Slides',
  thumbnailUrl: '/template-previews/marketing-slides.jpg',
  description:
    'One image per photo or clip frame, each with its own text placed on the frame, a brand tag and a call to action. Downloaded as a ZIP.',
  output: 'stills',
  mediaSlots: [
    scenesSlot('stills', 'Photos and videos, one image each (a video gives its fragment’s first frame)'),
  ],
  // Images have no length: one frame per scene (see resolveMetadata).
  duration: { default: 1, min: 1, max: 1 },
  texts: sceneListTexts(),
  params: { scenes: slidesField(), text: textStyleParam(), product: productField() },
  defaults: {
    format: '4:5',
    music: { enabled: false },
    style: { colors: { background: '#000000' } },
  },
  ui: {
    // The product has its own bar above the settings.
    hiddenFields: [PRODUCT_PATH, ...SCENE_LIST_HIDDEN_STYLE],
    groups: sceneListGroups('stills'),
  },
  resolveMetadata: (props) => ({
    ...FORMATS[props.format],
    fps: props.fps,
    durationInFrames: sceneCount(props.media),
  }),
  posterFrame: () => 0,
  itemFrame: (props, slotKey, index) =>
    slotKey === SCENES_SLOT_KEY ? Math.min(Math.max(0, index), sceneCount(props.media) - 1) : 0,
});

export type MarketingSlidesProps = z.output<typeof marketingSlidesTemplate.schema>;
