import { ColorSchema, defineTemplate, FORMATS } from '@vgen/shared';
import { z } from 'zod';
import { SPLITS } from '../../core/slides/geometry.js';
import { BACKGROUNDS, CARD_SHAPES } from './layout.js';
import { checkPhotoPairCrossMedia, preparePhotoPairCross } from './prepare.js';

/** Most slides of an Instagram carousel. */
export const MAX_SLIDES = 20;

/** Which slides get the frame. */
export const FRAME_MODES = ['off', 'first', 'all'] as const;
export type FrameMode = (typeof FRAME_MODES)[number];

/** Slides of a photo list (at least one: an empty carousel previews placeholders). */
const slideCount = (photos: unknown): number =>
  Math.max(1, Math.floor((Array.isArray(photos) ? photos.length : 0) / 2));

const slider = (title: string, min: number, max: number, value: number, step: number, unit?: string) =>
  z
    .number()
    .min(min)
    .max(max)
    .default(value)
    .meta({ title, widget: 'slider', step, ...(unit ? { unit } : {}) });

/**
 * Carousel slides from pairs of two different photos laid over each other: the frame cut in two
 * halves, one photo in each, and two centred cards on top showing them the other way round (or
 * one photo full frame with the other as a card). Images, not a video: one JPEG per pair.
 */
export const photoPairCrossTemplate = defineTemplate({
  id: 'photo-pair-cross',
  engine: 'remotion',
  version: '1.0.0',
  name: 'Photo Pair — Cross Collage',
  thumbnailUrl: '/template-previews/photo-pair-cross.jpg',
  description:
    'Carousel slides: two photos as halves of the frame with each one as a card over the other, optional frame. One image per pair, downloaded as a ZIP.',
  output: 'stills',
  mediaSlots: [
    {
      key: 'photos',
      kind: 'image',
      label: 'Photos',
      description:
        'Pairs in order: first, second, first, second… Sorted by file name on upload; drag to fix.',
      required: true,
      multiple: { min: 2, max: MAX_SLIDES * 2 },
      group: { size: 2, labels: ['First', 'Second'] },
    },
  ],
  // Images have no length: one frame per slide (see resolveMetadata).
  duration: { default: 1, min: 1, max: 1 },
  texts: {},
  params: {
    background: z
      .enum(BACKGROUNDS)
      .default('halves')
      .meta({
        title: 'Background',
        widget: 'segmented',
        optionLabels: { halves: 'Both photos (halves)', single: 'One photo' },
      }),
    swap: z.boolean().default(false).meta({ title: 'Swap photos', widget: 'switch' }),
    split: z
      .enum(SPLITS)
      .default('left-right')
      .meta({
        title: 'Halves',
        widget: 'segmented',
        optionLabels: { 'left-right': 'Side by side', 'top-bottom': 'One above the other' },
        optionIcons: { 'left-right': 'layout-columns', 'top-bottom': 'layout-rows' },
      }),
    gap: slider('Gap between halves', 0, 40, 0, 1, 'px'),
    cardSize: slider('Size', 20, 90, 41, 1, '%'),
    cardShape: z
      .enum(CARD_SHAPES)
      .default('frame')
      .meta({
        title: 'Proportions',
        widget: 'segmented',
        optionLabels: { frame: 'As the slide', square: '1:1', portrait: '4:5', photo: 'Photo' },
      }),
    cardGap: slider('Gap between cards', 0, 80, 0, 1, 'px'),
    frame: z
      .object({
        mode: z
          .enum(FRAME_MODES)
          .default('off')
          .meta({
            title: 'Show on',
            widget: 'segmented',
            optionLabels: { off: 'Off', first: 'First slide', all: 'All slides' },
          }),
        color: ColorSchema.default('#ffffff').meta({ title: 'Colour' }),
        width: slider('Width', 1, 60, 10, 1, 'px'),
      })
      .prefault({})
      .meta({ title: 'Frame', widget: 'popover' }),
  },
  defaults: {
    format: '3:4',
    music: { enabled: false },
    style: { colors: { background: '#000000' } },
  },
  ui: {
    groups: [
      { id: 'layout', label: 'Layout', fields: ['params.background', 'params.swap'] },
      {
        id: 'halves',
        label: 'Halves',
        fields: ['params.split', 'params.gap', 'params.cardGap'],
        visibleWhen: { field: 'params.background', equals: ['halves'] },
      },
      { id: 'cards', label: 'Photos on top', fields: ['params.cardSize', 'params.cardShape'] },
      { id: 'frame', label: 'Frame', fields: ['params.frame'] },
    ],
    // Only the background colour (the gap between halves) of the shared style applies.
    hiddenFields: [
      'style.fonts',
      'style.colors.text',
      'style.colors.accent',
      'style.radius',
      'style.vignette',
      'style.grain',
    ],
  },
  // One frame per slide: a pair of photos.
  resolveMetadata: (props) => ({
    ...FORMATS[props.format],
    fps: props.fps,
    durationInFrames: slideCount(props.media['photos']),
  }),
  posterFrame: () => 0,
  checkMedia: checkPhotoPairCrossMedia,
  prepareAssets: preparePhotoPairCross,
});

export type PhotoPairCrossProps = z.output<typeof photoPairCrossTemplate.schema>;
