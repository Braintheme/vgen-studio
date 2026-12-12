import {
  ColorSchema,
  defineTemplate,
  FontIdSchema,
  FORMATS,
  imageAssetField,
  soundEffectField,
  soundEffectTracks,
  textField,
  videoRangeField,
  videoRangeSec,
  videoSlot,
  type VideoRange,
} from '@vgen/shared';
import { z } from 'zod';
import { paletteGradeFields, paletteGradeGroups } from '../../core/palette-grade/fields.js';
import {
  gradeTimeline,
  HOLD_SEC,
  PROCESS_SEC,
  type GradeTimeline,
} from '../../core/palette-grade/timeline.js';
import { photoAdjustmentsField } from '../../core/photo-adjust/schema.js';
import { backgroundField } from '../../core/backgrounds/registry.js';
import { alignBeforeAfter } from '../../core/pairs/align-pair.js';
import { checkBeforeAfterMedia } from '../../core/pairs/pair-checks.js';
import {
  REVEAL_EFFECTS,
  revealEffectField,
  SLIDING_REVEALS,
  type RevealEffectId,
} from '../../core/reveals/registry.js';
import { slideDirectionField } from '../../core/scene/direction.js';
import { TITLE_STYLE_LABELS, TITLE_STYLES, titleLayoutFields } from '../../core/styled-title/fields.js';
import {
  instagramTitleFields,
  instagramTitleText,
  titleGroups,
} from '../../core/styled-title/instagram-fields.js';
import { seamTransitionField } from '../../core/transitions/registry.js';
import { videoFramingField } from '../../core/video-framing/framing.js';
import { videoGradeField } from '../../core/video-grade/schema.js';
import { ctaStyleFields } from '../../core/cta/fields.js';
import { alignPairsInList } from '../../core/pairs/align-pair.js';
import { PHOTO_FADE_SEC, PHOTO_SETS, reelTimeline, type PhotoSet, type ReelTimeline } from './timeline.js';

export const TITLE_SIZES = ['s', 'm', 'l'] as const;
export const TITLE_ANIMATIONS = ['rise', 'none', 'pop'] as const;
export const FINALES = ['card', 'palette'] as const;

/** Transitions that suit a zoom between sections. */
const SEAM_OPTIONS = ['punch-zoom', 'zoom-through', 'fade', 'soft-focus', 'none'] as const;

/** Photo changes inside the card. Pinned: effects added to the registry later are opt-in. */
const CHANGES = [
  'cut',
  'crossfade',
  'diagonal-wipe',
  'circle-reveal',
  'blinds',
  'split-sweep',
  'split-slider',
  'slide-over',
  'line-wipe',
] as const;

const slider = (title: string, min: number, max: number, value: number, step: number, unit?: string) =>
  z
    .number()
    .min(min)
    .max(max)
    .default(value)
    .meta({ title, widget: 'slider', step, ...(unit ? { unit } : {}) });

/**
 * A preset showcase (reference: references/2): the user's clip of taking the shot with a
 * styled title, a zoom into the camera, the Lightroom settings as a screenshot slideshow on
 * an animated background, another zoom, and the before/after inside an instant-photo card.
 */
export const presetReelTemplate = defineTemplate({
  id: 'preset-reel',
  engine: 'remotion',
  version: '1.15.1',
  name: 'Preset Reel',
  // Gallery card (admin static file; regenerate from fixture renders when the look changes).
  thumbnailUrl: '/template-previews/preset-reel.jpg',
  description:
    'Your clip with a title, a zoom into the camera, the Lightroom settings screenshots, then the before/after on an instant-photo card.',
  mediaSlots: [
    videoSlot('clip', {
      label: 'Clip',
      required: true,
      description: 'Video of taking the shot (MP4, MOV)',
      range: 'params.clip',
    }),
    {
      key: 'settings',
      kind: 'image',
      label: 'Settings screenshots',
      required: false,
      // Off for a reel without settings: the files may stay here, unused.
      requiredWhen: { field: 'params.showSettings', equals: [true] },
      description: 'In the order they are shown',
      multiple: { min: 1, max: 25 },
    },
    // One pair (the default); the list modes read `photos` instead.
    {
      key: 'before',
      kind: 'image',
      label: 'Before',
      required: false,
      requiredWhen: { field: 'params.photoSet', equals: ['pair'] },
      description: 'Original photo',
    },
    {
      key: 'after',
      kind: 'image',
      label: 'After',
      required: false,
      requiredWhen: { field: 'params.photoSet', equals: ['pair'] },
      description: 'Edited photo, same framing',
    },
    {
      key: 'photos',
      kind: 'image',
      label: 'Photos',
      required: false,
      requiredWhen: { field: 'params.photoSet', equals: ['pairs', 'photos'] },
      description: 'Pairs: before, after, before, after… (sorted by name). Photos: in this order.',
      // One photo is enough for photos only; pairs need whole groups of two (checked with the settings).
      multiple: { min: 1, max: 20 },
      group: { size: 2, labels: ['Before', 'After'] },
      groupWhen: { field: 'params.photoSet', equals: ['pairs'] },
    },
  ],
  // The length follows the content (clip + screenshots + card); this field is hidden.
  duration: { default: 20, min: 4, max: 90 },
  texts: {
    // The title is a series' hook, reused across videos: presets keep it.
    titleLead: textField({
      label: 'Title: first line',
      default: 'How to get that',
      maxLength: 40,
      scope: 'style',
    }),
    titleHero: textField({
      label: 'Title: main line',
      default: '"Aesthetic"',
      maxLength: 28,
      scope: 'style',
    }),
    titleTail: textField({
      label: 'Title: last line (*accent*)',
      default: 'Look in *Lightroom*',
      maxLength: 40,
      scope: 'style',
    }),
    // The `instagram` title style's own text.
    titleText: instagramTitleText('How to get that\n"Aesthetic" look\nin Lightroom'),
    settingsTitle: textField({
      label: 'Settings title',
      default: 'Lightroom Settings',
      maxLength: 32,
      scope: 'style',
    }),
    cardTitle: textField({ label: 'Card title', default: 'Shot on Canon T1000', maxLength: 40 }),
    cardLens: textField({ label: 'Lens', default: '50MM', maxLength: 24 }),
    cardExposure: textField({ label: 'Exposure', default: '1/2500  F1.2  ISO 100', maxLength: 40 }),
    cardFooter: textField({
      label: 'Card footer',
      default: 'YOURSITE.COM - Premium Lightroom Presets',
      maxLength: 60,
      scope: 'style',
    }),
    settingsFooter: textField({
      label: 'Line under the screenshots',
      default: 'Follow for more :)',
      maxLength: 48,
      enabled: false,
      scope: 'style',
    }),
    // The call to action under the card (references/7).
    ctaQuestion: textField({
      label: 'Question',
      default: 'WANT THIS LOOK?',
      maxLength: 80,
      multiline: true,
      scope: 'style',
    }),
    ctaLead: textField({
      label: 'Call to action: first line',
      default: 'COMMENT',
      maxLength: 24,
      scope: 'style',
    }),
    ctaWord: textField({
      label: 'Call to action: big word',
      default: 'PRESET',
      maxLength: 16,
      scope: 'style',
    }),
    // Palette finale.
    beforeLabel: textField({ label: 'Before label', default: 'BEFORE', maxLength: 16, scope: 'style' }),
    afterLabel: textField({ label: 'After label', default: 'AFTER', maxLength: 16, scope: 'style' }),
  },
  params: {
    // Shared by every before/after template (two columns in the admin).
    adjust: photoAdjustmentsField(),
    clip: videoRangeField({ label: 'Clip fragment', minSec: 3, maxSec: 30, defaultSec: 12 }),
    // Colour grading of the clip (preview = render; neutral by default).
    clipGrade: videoGradeField(),
    framing: videoFramingField(),
    punchIn: z
      .object({
        enabled: z.boolean().default(true).meta({ title: 'Punch-in on the camera', widget: 'switch' }),
        atSec: slider('Punch-in at (into the fragment)', 0, 30, 8, 0.1, 's'),
        scale: slider('Punch-in zoom', 1.2, 3, 2, 0.05, '×'),
        x: slider('Punch-in point: left / right', -1, 1, 0, 0.05),
        y: slider('Punch-in point: up / down', -1, 1, -0.1, 0.05),
      })
      .prefault({})
      .meta({ title: 'Punch-in', scope: 'content' }),
    clipAudio: z
      .object({
        enabled: z.boolean().default(false).meta({ title: 'Sound of the clip', widget: 'switch' }),
        volume: slider('Clip volume', 0, 1, 0.6, 0.05),
      })
      .prefault({}),
    titleStyle: z
      .enum(['reel', ...TITLE_STYLES])
      .default('reel')
      .meta({
        title: 'Title style',
        widget: 'select',
        optionLabels: { reel: 'Reel', ...TITLE_STYLE_LABELS },
      }),
    titleSize: z
      .enum(TITLE_SIZES)
      .default('m')
      .meta({
        title: 'Title size',
        widget: 'segmented',
        optionLabels: { s: 'Small', m: 'Medium', l: 'Large' },
      }),
    // On top of the size above, which older presets hold.
    titleScale: slider('Fine size', 0.7, 1.4, 1, 0.05, '×'),
    titleOwnColors: z.boolean().default(false).meta({ title: 'Own title colours', widget: 'switch' }),
    titleColor: ColorSchema.default('#ffffff').meta({ title: 'Title colour' }),
    titleAccent: ColorSchema.default('#e4f028').meta({ title: 'Title accent colour' }),
    titleAccentFont: FontIdSchema.default('jetbrains-mono').meta({
      title: 'Accent word font',
      widget: 'font',
    }),
    ...titleLayoutFields({ lineGap: 0, shadow: { opacity: 0.35, blur: 12, x: 0, y: 2 } }),
    ...instagramTitleFields(),
    titleImage: imageAssetField({
      label: 'Title image',
      hint: 'A picture (e.g. a PNG logo with transparency): in place of the main line, or under the text in the Instagram look. Presets keep it.',
    }),
    titleImageWidth: slider('Image width', 0.15, 1, 0.6, 0.01, '×'),
    titleImageGap: slider('Gap above the image', 0, 240, 32, 1, 'px'),
    titleAnimation: z
      .enum(TITLE_ANIMATIONS)
      .default('rise')
      .meta({
        title: 'Title entrance',
        widget: 'segmented',
        optionLabels: { rise: 'Rise', none: 'None', pop: 'Pop' },
      }),
    showSettings: z.boolean().default(true).meta({ title: 'Show the screenshots', widget: 'switch' }),
    background: backgroundField({ title: 'Settings background', default: 'light-streaks' }),
    screenSec: slider('Time per screenshot', 0.3, 3, 0.8, 0.05, 's'),
    screenScale: slider('Screenshot size', 0.5, 1.2, 1, 0.05, '×'),
    settingsPhotoBg: z.boolean().default(false).meta({
      title: 'Blurred photo background',
      widget: 'switch',
      hint: 'The first edited photo, heavily blurred, behind the screenshots instead of the background above.',
    }),
    settingsPhotoDim: slider('Photo background dim', 0, 0.9, 0.25, 0.05),
    screenBorder: z
      .object({
        width: slider('Border width', 0, 32, 16, 1, 'px'),
        color: ColorSchema.default('#a3a8a3').meta({ title: 'Border color' }),
        radius: slider('Corner radius', 0, 40, 3, 1, 'px'),
      })
      .prefault({}),
    panelFloat: z.boolean().default(true).meta({ title: 'Screenshots float gently', widget: 'switch' }),
    // The last scene: the instant card (the reference), or palette-grade's process full screen.
    finale: z
      .enum(FINALES)
      .default('card')
      .meta({
        title: 'Finale',
        widget: 'segmented',
        optionLabels: { card: 'Instant card', palette: 'Palette grade' },
      }),
    // What the card shows (references/7): one pair, pairs from a list, or edited photos only.
    photoSet: z
      .enum(PHOTO_SETS)
      .default('pair')
      .meta({
        title: 'Photos',
        widget: 'segmented',
        optionLabels: { pair: 'One pair', pairs: 'Pairs from a list', photos: 'Photos from a list' },
        hint: 'Pairs: each pair is revealed in turn, with a cut between pairs. Photos: edited photos only, one after another. The palette finale uses the first pair.',
      }),
    photoSec: slider('Each photo shows for', 0.1, 4, 1.2, 0.05, 's'),
    photoTransition: revealEffectField({
      title: 'Transition between photos',
      allowed: CHANGES,
      default: 'crossfade',
    }),
    // For both transitions: only one of them is in use at a time (`photoSet`).
    slideDirection: slideDirectionField(),
    changeSpeed: slider('Transition speed', 0.5, 4, 1, 0.1, '×'),
    cardZoom: z.number().min(0).max(20).default(8).meta({
      title: 'Zoom on each photo',
      widget: 'slider',
      step: 1,
      unit: '%',
      hint: 'Each photo starts this much larger and settles to its size. 0 = the photo stays still.',
    }),
    cardSize: slider('Card size', 0.5, 1, 1, 0.01, '×'),
    cardBorder: z.number().min(0).max(3).default(1).meta({
      title: 'Card border',
      widget: 'slider',
      step: 0.05,
      unit: '×',
      hint: 'The white border around the photo: 1 = the original thin border, 0 = none.',
    }),
    cardCorners: z.number().min(0).max(2).default(1).meta({
      title: 'Card corner radius',
      widget: 'slider',
      step: 0.05,
      unit: '×',
      hint: "Times Style's corner radius: 1 = as before, 0 = square corners.",
    }),
    cta: z.boolean().default(false).meta({ title: 'Call to action under the card', widget: 'switch' }),
    ctaPlate: ColorSchema.default('#1f1f1f').meta({ title: 'Question plate colour' }),
    ...ctaStyleFields(),
    palette: z
      .object({
        ...paletteGradeFields(),
        afterHoldSec: slider('After photo holds', HOLD_SEC.minOutro, 6, 2.3, 0.1, 's'),
      })
      .prefault({}),
    revealEffect: revealEffectField({
      title: 'Before / after transition',
      allowed: CHANGES,
      default: 'line-wipe',
    }),
    beforeHoldSec: slider('Before shows for', 0.1, 3, 0.8, 0.05, 's'),
    afterHoldSec: slider('After shows for', 0.1, 5, 1.5, 0.05, 's'),
    backdropDim: slider('Card background dim', 0, 0.9, 0.55, 0.05),
    toSettings: seamTransitionField({
      title: 'Clip → settings',
      allowed: SEAM_OPTIONS,
      default: 'punch-zoom',
    }),
    toCard: seamTransitionField({ title: 'Into the finale', allowed: SEAM_OPTIONS, default: 'punch-zoom' }),
    shutterSound: soundEffectField({ label: 'Shutter sound before the zoom' }),
    shutterBeforeSec: slider('Shutter before the zoom', 0.2, 1.5, 0.6, 0.05, 's'),
    // Starts with the wipe inside the card, whatever its length (short built-in or a long track).
    swooshSound: soundEffectField({ label: 'Swoosh on the before / after', volume: 0.6 }),
  },
  defaults: {
    style: {
      colors: { background: '#0a0605', text: '#ffffff', accent: '#e4f028' },
      fonts: { heading: 'montserrat', body: 'inter' },
      radius: 8,
      vignette: 0,
      grain: 0,
    },
  },
  ui: {
    hiddenFields: ['durationSec'],
    groups: [
      {
        id: 'clip',
        label: 'Clip',
        fields: ['params.clip', 'params.framing', 'params.punchIn', 'params.clipAudio'],
      },
      { id: 'clip-grade', label: 'Clip color grading', fields: ['params.clipGrade'], resettable: true },
      ...titleGroups({
        styles: ['reel', ...TITLE_STYLES],
        textPath: 'texts.titleText',
        entranceField: 'params.titleAnimation',
        instagramFields: ['params.titleImage', 'params.titleImageWidth', 'params.titleImageGap'],
        layoutFields: [
          'params.titleSize',
          'params.titleScale',
          'params.titlePosition',
          'params.titleOffsetY',
        ],
        title: {
          id: 'title',
          label: 'Title',
          fields: [
            'texts.titleLead',
            'texts.titleHero',
            'texts.titleTail',
            'params.titleStyle',
            'params.titleImage',
            'params.titleImageWidth',
          ],
          popovers: [
            {
              id: 'title-font',
              label: 'Font & entrance',
              fields: ['params.titleAccentFont', 'params.titleAnimation'],
            },
            {
              id: 'title-colors',
              label: 'Colours',
              fields: ['params.titleOwnColors', 'params.titleColor', 'params.titleAccent'],
            },
            {
              id: 'title-layout',
              label: 'Size & position',
              fields: [
                'params.titleSize',
                'params.titleScale',
                'params.titlePosition',
                'params.titleOffsetY',
                'params.titleKickerGap',
                'params.titleLineGap',
                'params.titleTailWeight',
              ],
            },
            { id: 'title-shadow', label: 'Shadow', fields: ['params.titleShadow'] },
          ],
        },
      }),
      { id: 'settings', label: 'Settings screenshots', fields: ['params.showSettings'] },
      {
        id: 'settings-look',
        label: 'Settings screenshots: look',
        visibleWhen: { field: 'params.showSettings', equals: [true] },
        fields: [
          'texts.settingsTitle',
          'params.background',
          'params.screenSec',
          'params.screenScale',
          'texts.settingsFooter',
          'params.settingsPhotoBg',
          'params.settingsPhotoDim',
          'params.screenBorder',
          'params.panelFloat',
          'params.toSettings',
        ],
      },
      { id: 'finale', label: 'Finale', fields: ['params.finale', 'params.photoSet'] },
      {
        id: 'card',
        label: 'Before / after card',
        visibleWhen: { field: 'params.finale', equals: ['card'] },
        fields: [
          'texts.cardTitle',
          'texts.cardLens',
          'texts.cardExposure',
          'texts.cardFooter',
          'params.photoSec',
          'params.photoTransition',
          'params.beforeHoldSec',
          'params.afterHoldSec',
          'params.revealEffect',
          'params.changeSpeed',
          'params.cardZoom',
          'params.backdropDim',
        ],
        fieldsWhen: {
          'params.photoSec': { field: 'params.photoSet', equals: ['photos'] },
          'params.photoTransition': { field: 'params.photoSet', equals: ['photos'] },
          'params.beforeHoldSec': { field: 'params.photoSet', equals: ['pair', 'pairs'] },
          'params.afterHoldSec': { field: 'params.photoSet', equals: ['pair', 'pairs'] },
          'params.revealEffect': { field: 'params.photoSet', equals: ['pair', 'pairs'] },
        },
        sideSettings: [
          {
            field: 'params.photoTransition',
            label: 'Slider',
            fields: ['params.slideDirection'],
            visibleWhen: { field: 'params.photoTransition', equals: SLIDING_REVEALS },
          },
          {
            field: 'params.revealEffect',
            label: 'Slider',
            fields: ['params.slideDirection'],
            visibleWhen: { field: 'params.revealEffect', equals: SLIDING_REVEALS },
          },
        ],
        popovers: [
          {
            id: 'card-frame',
            label: 'Card size & border',
            fields: ['params.cardSize', 'params.cardBorder', 'params.cardCorners'],
          },
        ],
      },
      {
        id: 'cta',
        label: 'Call to action',
        visibleWhen: { field: 'params.finale', equals: ['card'] },
        fields: ['params.cta', 'texts.ctaQuestion', 'texts.ctaLead', 'texts.ctaWord'],
        popovers: [
          {
            id: 'cta-colors',
            label: 'Colours',
            fields: ['params.ctaPlate', 'params.ctaTopColor', 'params.ctaBottomColor', 'params.ctaLeadColor'],
          },
          {
            id: 'cta-look',
            label: 'Size & entrance',
            fields: ['params.ctaSize', 'params.ctaGrain', 'params.ctaShadow', 'params.ctaEntrance'],
          },
        ],
      },
      ...paletteGradeGroups('params.palette.', ['texts.beforeLabel', 'texts.afterLabel'], 'palette-', [
        'params.palette.afterHoldSec',
      ]).map((group) => ({
        ...group,
        label: `Palette: ${group.label.toLowerCase()}`,
        visibleWhen: { field: 'params.finale', equals: ['palette'] },
      })),
      {
        id: 'seams',
        label: 'Transitions & sounds',
        fields: ['params.toCard', 'params.shutterSound', 'params.shutterBeforeSec', 'params.swooshSound'],
      },
      { id: 'photos', label: 'Photo adjustments', fields: ['params.adjust'] },
    ],
    slotActions: [{ type: 'swap', slots: ['before', 'after'], label: 'Swap before / after' }],
  },
  resolveMetadata: (props) => ({
    ...FORMATS[props.format],
    fps: props.fps,
    durationInFrames: timelineOf(props).totalFrames,
  }),
  // The card with the after photo, just after the wipe.
  posterFrame: (props) => {
    const timeline = timelineOf(props);
    const palette = paletteTimelineOf(props);
    return palette
      ? Math.min(timeline.totalFrames - 1, timeline.card.from + palette.end + Math.round(0.3 * props.fps))
      : Math.min(timeline.totalFrames - 1, timeline.reveal.from + timeline.reveal.duration + 2);
  },
  checkMedia: checkBeforeAfterMedia,
  // One pair: the after photo is aligned to the before; pairs from a list: each pair likewise.
  prepareAssets: async (context) =>
    alignPairsInList(
      { ...context, media: await alignBeforeAfter(context) },
      'photos',
      (context.props as { params: { photoSet: PhotoSet } }).params.photoSet === 'pairs',
    ),
  imageAssets: (props): Readonly<Record<string, string>> =>
    props.params.titleImage ? { title: props.params.titleImage } : {},
  soundTracks: (props) =>
    soundEffectTracks({ shutter: props.params.shutterSound, swoosh: props.params.swooshSound }),
});

export type PresetReelProps = z.output<typeof presetReelTemplate.schema>;

/** What the timeline depends on (structural, so the manifest can use it before its own type exists). */
interface TimelineProps {
  readonly fps: number;
  readonly media: Readonly<Record<string, unknown>>;
  readonly params: {
    readonly clip: VideoRange;
    readonly screenSec: number;
    readonly showSettings: boolean;
    readonly beforeHoldSec: number;
    readonly afterHoldSec: number;
    readonly revealEffect: RevealEffectId;
    readonly punchIn: { readonly enabled: boolean; readonly atSec: number };
    readonly shutterBeforeSec: number;
    readonly finale: (typeof FINALES)[number];
    readonly photoSet: PhotoSet;
    readonly photoSec: number;
    readonly photoTransition: RevealEffectId;
    readonly changeSpeed: number;
    readonly palette: {
      readonly introHoldSec: number;
      readonly processSpeed: number;
      readonly afterHoldSec: number;
    };
  };
}

/** The palette finale's own timeline (local frames), or null for the card. */
export function paletteTimelineOf(props: TimelineProps): GradeTimeline | null {
  const { params } = props;
  if (params.finale !== 'palette') return null;
  const { introHoldSec, processSpeed, afterHoldSec } = params.palette;
  return gradeTimeline({
    durationSec: introHoldSec + PROCESS_SEC.end / processSpeed + afterHoldSec,
    fps: props.fps,
    introHoldSec,
    speed: processSpeed,
  });
}

/** The timeline of given props (screens = uploaded screenshots; at least one, unless the section is off). */
export function timelineOf(props: TimelineProps): ReelTimeline {
  const palette = paletteTimelineOf(props);
  const { params } = props;
  const screens = props.media['settings'];
  const photos = props.media['photos'];
  const listed = Array.isArray(photos) ? photos.length : 0;
  return reelTimeline({
    fps: props.fps,
    clipSec: videoRangeSec(params.clip),
    screens: Array.isArray(screens) ? screens.length : 0,
    screenSec: params.screenSec,
    showSettings: params.showSettings,
    beforeHoldSec: params.beforeHoldSec,
    revealSec: REVEAL_EFFECTS.get(params.revealEffect).durationSec / params.changeSpeed,
    afterHoldSec: params.afterHoldSec,
    punchInAtSec: params.punchIn.enabled ? params.punchIn.atSec : null,
    shutterBeforeSec: params.shutterBeforeSec,
    finaleSec: palette ? palette.totalFrames / props.fps : null,
    photoSet: params.photoSet,
    items: params.photoSet === 'pairs' ? Math.floor(listed / 2) : listed,
    photoSec: params.photoSec,
    // The crossfade between photos keeps the length it shipped with, not the effect's own.
    photoFadeSec:
      (params.photoTransition === 'crossfade'
        ? PHOTO_FADE_SEC
        : REVEAL_EFFECTS.get(params.photoTransition).durationSec) / params.changeSpeed,
  });
}
