import { DEFAULT_TEMPLATE_FORMATS, defineTemplate, FORMATS } from '@vgen/shared';
import { z } from 'zod';
import { easingField } from '../../core/easing/presets.js';
import { PLACEMENTS } from './spots.js';
import { nestTimeline, type NestTimeline, type NestTiming } from './timeline.js';

/** Most photos in one chain. */
export const MAX_PHOTOS = 20;

export const MOTIONS = ['stepped', 'smooth'] as const;
export const DIRECTIONS = ['out', 'in'] as const;
export const SLOW_ZOOMS = ['last', 'beforeLast'] as const;

const slider = (
  title: string,
  min: number,
  max: number,
  value: number,
  step: number,
  unit: string | null,
  hint: string,
) =>
  z
    .number()
    .min(min)
    .max(max)
    .default(value)
    .meta({ title, widget: 'slider', step, hint, ...(unit ? { unit } : {}) });

const toggle = (title: string, value: boolean, hint: string) =>
  z.boolean().default(value).meta({ title, widget: 'switch', hint });

/**
 * A chain of photos (references/6): each one sits as a small copy of the frame in a calm spot of
 * the next photo, and one camera pulls back through them all (a Droste zoom). Stop-motion steps
 * by default, or a smooth zoom.
 */
export const photoNestZoomableTemplate = defineTemplate({
  id: 'photo-nest-zoomable',
  engine: 'remotion',
  version: '2.5.0',
  name: 'Photo Nest Zoomable',
  thumbnailUrl: '/template-previews/photo-nest-zoomable.jpg',
  description:
    'Photos nested inside each other; the camera pulls back from one to the next (or dives in), like an endless zoom. Stop-motion steps or smooth; length follows the number of photos.',
  mediaSlots: [
    {
      key: 'photos',
      kind: 'image',
      label: 'Photos',
      description:
        'In order: the first one starts the video, the last one ends it (zooming out, each photo sits inside the next one; zooming in, the camera dives from each photo into the next).',
      required: true,
      multiple: { min: 2, max: MAX_PHOTOS },
      // The camera starts each zoom ~7× into the next photo: keep the originals' pixels
      // (25 MP photos stay sharp around the small ones), up to 6144 px on the long side.
      resolution: { oversample: 8, maxSide: 6144 },
    },
  ],
  // The length follows the photos (see resolveMetadata).
  duration: { default: 7.6, min: 1, max: 120 },
  formats: [...DEFAULT_TEMPLATE_FORMATS, '4:3'],
  texts: {},
  params: {
    zoomSec: slider(
      'Zoom duration',
      0.3,
      3,
      1,
      0.05,
      's',
      'How long one pull-back lasts: from a photo filling the frame to the whole next photo around it.',
    ),
    holdSec: slider(
      'Pause between zooms',
      0,
      3,
      0.2,
      0.05,
      's',
      'How long the camera rests on each photo before pulling back again. 0 = one continuous zoom.',
    ),
    firstHoldSec: slider(
      'First photo alone',
      0,
      3,
      0.1,
      0.05,
      's',
      'How long the first photo fills the frame before the first pull-back.',
    ),
    endHoldSec: slider(
      'Last photo',
      0.2,
      5,
      0.5,
      0.1,
      's',
      'How long the last photo, with all the others nested inside it, stays at the end.',
    ),
    variety: slider(
      'Uneven rhythm',
      0,
      100,
      50,
      5,
      '%',
      'A person never zooms like a metronome: each zoom and pause is a bit longer or shorter, and in stop-motion the steps come at uneven intervals (2–4 frames) and jump by uneven amounts. 0 = perfectly even. The total length stays the same.',
    ),
    carry: slider(
      'Keep moving',
      0,
      80,
      0,
      5,
      '%',
      'The next zoom starts before the previous one has settled, like flicking photos on a phone: the camera slows down near each photo but never quite stops. The share of a zoom that overlaps the next one; 0 = stop on every photo (plus the pause).',
    ),
    slowEnding: slider(
      'Slow-motion ending',
      0,
      300,
      0,
      10,
      '%',
      'One zoom near the end goes in slow motion: it lasts this much longer (100 % = twice as long, 200 % = three times) and glides at an even speed, then the video goes on. 0 = no slow-down. Makes the video longer.',
    ),
    slowEndingAt: z
      .enum(SLOW_ZOOMS)
      .default('beforeLast')
      .meta({
        title: 'Slow zoom',
        widget: 'segmented',
        optionLabels: { beforeLast: 'One before last', last: 'Last' },
        hint: 'Which zoom goes in slow motion. One before last: the slow zoom, then a last one at normal speed (the reference). Last: the video ends on the slow zoom.',
      }),
    direction: z
      .enum(DIRECTIONS)
      .default('out')
      .meta({
        title: 'Direction',
        widget: 'segmented',
        optionLabels: { out: 'Zoom out', in: 'Zoom in' },
        hint: 'Zoom out: from the first photo the camera pulls back, each photo ending up small inside the next one. Zoom in: the camera starts on the first photo and dives into the small photo inside it, then into the one inside that, and so on. Photos keep your order in both.',
      }),
    defocus: slider(
      'Focus pull',
      0,
      100,
      0,
      5,
      '%',
      'The photo the camera is arriving at starts soft and comes into focus during the zoom, as if the lens were finding it. 0 = always sharp. Costs some render time.',
    ),
    motion: z
      .enum(MOTIONS)
      .default('stepped')
      .meta({
        title: 'Motion',
        widget: 'segmented',
        optionLabels: { stepped: 'Stop-motion steps', smooth: 'Smooth' },
        hint: 'Stop-motion: the zoom jumps in small steps, a hand-animated look (the reference). Smooth: one continuous zoom.',
      }),
    zoomCurve: easingField(
      'Speed curve',
      'sine',
      'How each pull-back speeds up and slows down, in both modes. Pinch: like zooming a photo on a phone (a quick push, then the momentum glides out). Linger: each photo stays almost still for a third of the zoom (time to look at it), then the camera speeds away. Wind-up first goes a little closer; Overshoot pulls back a little too far and settles.',
    ),
    handFeel: slider(
      'Hand feel',
      0,
      100,
      50,
      5,
      '%',
      'Makes the zoom look done by hand, like pinching photos out with two fingers: the picture drifts a little, turns a degree or two and the speed wavers. 0 = an exact, even zoom. Each photo still fills the frame exactly when the camera reaches it.',
    ),
    posesPerSec: slider(
      'Steps per second',
      4,
      15,
      10,
      1,
      null,
      'How many times per second the picture changes while zooming. Fewer = choppier, more = closer to smooth. The reference uses 10.',
    ),
    frameBlend: toggle(
      'Blend steps',
      false,
      'On the frame where a new step appears, mix it half and half with the previous one: a light ghost, like motion blur.',
    ),
    placement: z
      .enum(PLACEMENTS)
      .default('auto')
      .meta({
        title: 'Where photos sit',
        widget: 'segmented',
        optionLabels: { auto: 'Calmest area', pattern: 'As the reference', random: 'Random' },
        hint: 'Where each photo sits inside the next one. Calmest area: the emptiest part of the next photo (sky, fog, a dark background). As the reference: the corners of the reference video. Random: another layout for each Variant.',
      }),
    placementSeed: slider('Variant', 1, 100, 1, 1, null, 'Another number gives another random layout.'),
    spotSize: slider(
      'Size',
      6,
      40,
      14,
      1,
      '%',
      'How big each photo is inside the next one, as a share of the frame. Smaller = a deeper, longer zoom.',
    ),
    shrinkAlongChain: toggle(
      'Smaller each time',
      false,
      'Each next photo sits a bit smaller than the one before (from 1.3× to 0.7× of Size), so the zoom gets deeper towards the end, as in the reference.',
    ),
    spotShadow: toggle(
      'Shadow',
      false,
      'A soft shadow under each photo, as if prints lay on top of each other.',
    ),
  },
  defaults: {
    format: '9:16',
    style: { colors: { background: '#000000' }, vignette: 0, grain: 0 },
    music: { fadeInSec: 0, fadeOutSec: 0.5 },
  },
  ui: {
    hiddenFields: [
      'durationSec',
      'style.fonts',
      'style.colors.text',
      'style.colors.accent',
      'style.colors.background',
      'style.radius',
    ],
    groups: [
      {
        id: 'timing',
        label: 'Timing',
        fields: [
          'params.zoomSec',
          'params.holdSec',
          'params.firstHoldSec',
          'params.endHoldSec',
          'params.variety',
          'params.carry',
        ],
      },
      {
        id: 'ending',
        label: 'Slow-motion ending',
        fields: ['params.slowEnding', 'params.slowEndingAt'],
      },
      {
        id: 'motion',
        label: 'Motion',
        fields: ['params.direction', 'params.motion', 'params.handFeel', 'params.defocus'],
        popovers: [{ id: 'curve', label: 'Speed curve', fields: ['params.zoomCurve'] }],
      },
      {
        id: 'steps',
        label: 'Stop-motion',
        fields: ['params.posesPerSec', 'params.frameBlend'],
        visibleWhen: { field: 'params.motion', equals: ['stepped'] },
      },
      {
        id: 'spots',
        label: 'Photos inside photos',
        fields: ['params.placement', 'params.spotSize', 'params.shrinkAlongChain', 'params.spotShadow'],
      },
      {
        id: 'random',
        label: 'Random layout',
        fields: ['params.placementSeed'],
        visibleWhen: { field: 'params.placement', equals: ['random'] },
      },
    ],
  },
  resolveMetadata: (props) => ({
    ...FORMATS[props.format],
    fps: props.fps,
    durationInFrames: timelineOf(props).totalFrames,
  }),
  // The whole nest in place, just before the end.
  posterFrame: (props) => Math.max(0, timelineOf(props).totalFrames - 2),
});

export type PhotoNestZoomableProps = z.output<typeof photoNestZoomableTemplate.schema>;

/** What the timeline depends on (structural, so the manifest can use it before its own type exists). */
interface TimelineProps {
  readonly fps: number;
  readonly seed: number;
  readonly media: Readonly<Record<string, unknown>>;
  readonly params: NestTiming & {
    readonly motion: (typeof MOTIONS)[number];
    readonly posesPerSec: number;
    readonly frameBlend: boolean;
    readonly variety: number;
    readonly carry: number;
    readonly slowEnding: number;
    readonly slowEndingAt: (typeof SLOW_ZOOMS)[number];
  };
}

const photoCount = (photos: unknown): number => (Array.isArray(photos) ? photos.length : 0);

export function timelineOf(props: TimelineProps): NestTimeline {
  const { params } = props;
  return nestTimeline(
    photoCount(props.media['photos']),
    params,
    {
      variety: params.variety / 100,
      carry: params.carry / 100,
      seed: props.seed,
      slow:
        params.slowEnding > 0
          ? { extra: params.slowEnding / 100, fromEnd: params.slowEndingAt === 'last' ? 1 : 2 }
          : null,
    },
    { posesPerSec: params.motion === 'stepped' ? params.posesPerSec : null, frameBlend: params.frameBlend },
    props.fps,
  );
}
