// Text layers: free-placed text boxes edited on the frame (marketing-reel, marketing-slides).
// The data model, shared by the templates that draw it and the admin's on-frame editor.
import { z } from 'zod';
import { AnyFontIdSchema, type AnyFontId } from '../fonts.js';
import { ColorSchema } from '../schema/base.js';

export const TEXT_ALIGNS = ['left', 'center', 'right'] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];

/** A plate behind the text: none, one per line, one box, or a pill. */
export const PLATE_MODES = ['none', 'lines', 'box', 'pill'] as const;
export type PlateMode = (typeof PLATE_MODES)[number];

/** How `*accent*` runs stand out: their own colour, a marker plate, or an underline. */
export const ACCENT_MODES = ['color', 'marker', 'underline'] as const;
export type AccentMode = (typeof ACCENT_MODES)[number];

export const ANCHORS = ['top', 'bottom'] as const;
export type TextAnchor = (typeof ANCHORS)[number];

/** Most extra text blocks one scene holds. */
export const MAX_TEXT_BLOCKS = 8;
/** Longest text of a layer. */
export const MAX_LAYER_TEXT = 400;
/** Longest call to action and brand tag (one each for the whole video). */
export const MAX_CTA_TEXT = 60;
export const MAX_BRAND_TEXT = 40;
/** Text size range, design pixels (the schema, the inspector and the frame's corner handle). */
export const TEXT_SIZE_RANGE = { min: 14, max: 320 } as const;

const number = (min: number, max: number, value: number) => z.number().min(min).max(max).default(value);

/**
 * How a layer looks (everything but where it is). Sizes are design pixels at 1080 px on the
 * short side of the frame, like every vgen template.
 */
export const textLookShape = (defaults: TextLook) => ({
  font: AnyFontIdSchema.default(defaults.font),
  weight: z.number().int().min(100).max(900).default(defaults.weight),
  size: number(TEXT_SIZE_RANGE.min, TEXT_SIZE_RANGE.max, defaults.size),
  color: ColorSchema.default(defaults.color),
  align: z.enum(TEXT_ALIGNS).default(defaults.align),
  italic: z.boolean().default(defaults.italic),
  uppercase: z.boolean().default(defaults.uppercase),
  lineHeight: number(0.8, 2.4, defaults.lineHeight),
  /** Pixels at the design size. */
  letterSpacing: number(-10, 40, defaults.letterSpacing),
  plate: z.enum(PLATE_MODES).default(defaults.plate),
  plateColor: ColorSchema.default(defaults.plateColor),
  /** Percent. */
  plateOpacity: number(0, 100, defaults.plateOpacity),
  radius: number(0, 120, defaults.radius),
  padding: number(0, 120, defaults.padding),
  strokeWidth: number(0, 30, defaults.strokeWidth),
  strokeColor: ColorSchema.default(defaults.strokeColor),
  /** 0..100: strength of a soft drop shadow. */
  shadow: number(0, 100, defaults.shadow),
  accentColor: ColorSchema.default(defaults.accentColor),
  accentMode: z.enum(ACCENT_MODES).default(defaults.accentMode),
});

export interface TextLook {
  readonly font: AnyFontId;
  readonly weight: number;
  readonly size: number;
  readonly color: string;
  readonly align: TextAlign;
  readonly italic: boolean;
  readonly uppercase: boolean;
  readonly lineHeight: number;
  readonly letterSpacing: number;
  readonly plate: PlateMode;
  readonly plateColor: string;
  readonly plateOpacity: number;
  readonly radius: number;
  readonly padding: number;
  readonly strokeWidth: number;
  readonly strokeColor: string;
  readonly shadow: number;
  readonly accentColor: string;
  readonly accentMode: AccentMode;
}

/** A neutral look: the shape of override schemas and of the key list. */
const BASE_LOOK: TextLook = {
  font: 'inter',
  weight: 400,
  size: 60,
  color: '#ffffff',
  align: 'left',
  italic: false,
  uppercase: false,
  lineHeight: 1.2,
  letterSpacing: 0,
  plate: 'none',
  plateColor: '#000000',
  plateOpacity: 100,
  radius: 0,
  padding: 0,
  strokeWidth: 0,
  strokeColor: '#000000',
  shadow: 0,
  accentColor: '#ffffff',
  accentMode: 'color',
};

export const TEXT_LOOK_KEYS = Object.keys(BASE_LOOK) as readonly (keyof TextLook)[];

/**
 * Where a layer is: its left edge and width in percent of the frame width, and the y of its top
 * (anchor `top`) or bottom edge (anchor `bottom`, the text grows upwards) in percent of the height.
 */
export const textPositionShape = (defaults: TextPosition) => ({
  x: number(-120, 120, defaults.x),
  y: number(-60, 160, defaults.y),
  w: number(8, 140, defaults.w),
  anchor: z.enum(ANCHORS).default(defaults.anchor),
});

export interface TextPosition {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly anchor: TextAnchor;
}

export const TEXT_POSITION_KEYS = [
  'x',
  'y',
  'w',
  'anchor',
] as const satisfies readonly (keyof TextPosition)[];

export const textLookSchema = (defaults: TextLook) => z.object(textLookShape(defaults)).prefault({});
export const textPositionSchema = (defaults: TextPosition) =>
  z.object(textPositionShape(defaults)).prefault({});

/** A look override: only the properties that differ from the look it is laid over. */
export const textLookOverrideSchema = z
  .object(
    Object.fromEntries(
      Object.entries(textLookShape(BASE_LOOK)).map(([key, schema]) => [
        key,
        // `unwrap` keeps the bounds and drops the placeholder default.
        (schema as z.ZodDefault<z.ZodType>).unwrap().optional(),
      ]),
    ) as { [K in keyof TextLook]: z.ZodOptional<z.ZodType<TextLook[K]>> },
  )
  .default({});
export type TextLookOverride = Partial<TextLook>;

/** A positioned layer with its own look (the call to action, the brand tag, a scene's main text). */
export const textLayerSchema = (look: TextLook, position: TextPosition) =>
  z.object({ look: textLookSchema(look), position: textPositionSchema(position) }).prefault({});
export interface TextLayerStyle {
  readonly look: TextLook;
  readonly position: TextPosition;
}

const BLOCK_ID = /^b[a-z0-9]{2,24}$/;

/** Whether a layer id is an extra block's (the fixed ones are `main`, `cta`, `brand`). */
export const isTextBlockId = (id: string): boolean => BLOCK_ID.test(id);

/** An extra text of one scene: placed on its own, its look laid over the scene's main look. */
export const textBlockSchema = z.object({
  id: z.string().regex(BLOCK_ID),
  text: z.string().max(MAX_LAYER_TEXT).default(''),
  look: textLookOverrideSchema,
  position: z.object(textPositionShape({ x: 10, y: 40, w: 80, anchor: 'top' })),
});
export type TextBlock = z.output<typeof textBlockSchema>;

/** Darkening under a scene's text, 0..100. */
const scrimSchema = z.number().min(0).max(100);

/**
 * A scene's own text settings (content), edited on the frame: where its main text sits (null:
 * the shared place), the main look's overrides, its darkening (null: the shared one), extra blocks.
 * Stored only; the admin's on-frame editor is its widget.
 */
export const sceneOverlaySchema = z
  .object({
    position: z
      .object(textPositionShape({ x: 6.7, y: 70, w: 80, anchor: 'bottom' }))
      .nullable()
      .default(null),
    look: textLookOverrideSchema,
    scrim: scrimSchema.nullable().default(null),
    blocks: z.array(textBlockSchema).max(MAX_TEXT_BLOCKS).default([]),
  })
  .prefault({})
  .meta({ title: 'Text on the frame', widget: 'scene-overlay' });

export interface TextStyleDefaults {
  readonly main: TextLayerStyle;
  readonly cta: TextLayerStyle;
  readonly brand: TextLayerStyle;
  readonly scrim: number;
}

/**
 * The text style shared by every scene (kept in presets): the main text's, the call to action's
 * and the brand tag's looks and places, and the darkening. Edited by the admin's text inspector.
 */
export const textStyleField = (defaults: TextStyleDefaults) =>
  z
    .object({
      main: textLayerSchema(defaults.main.look, defaults.main.position),
      cta: textLayerSchema(defaults.cta.look, defaults.cta.position),
      brand: textLayerSchema(defaults.brand.look, defaults.brand.position),
      scrim: scrimSchema.default(defaults.scrim),
    })
    .prefault({})
    .meta({ title: 'Text style', widget: 'text-style', scope: 'style' });
