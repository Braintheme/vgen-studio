import { z } from 'zod';
import { FormatSchema } from '../formats.js';
import { TEMPLATE_OUTPUTS } from '../template/definition.js';
import { SLOT_MEDIA_KINDS } from '../template/media-slots.js';

export const MediaSlotDtoSchema = z.object({
  key: z.string(),
  /** `visual`: photos and videos, item by item. */
  kind: z.enum(SLOT_MEDIA_KINDS),
  label: z.string(),
  description: z.string().optional(),
  required: z.boolean(),
  requiredWhen: z
    .object({ field: z.string(), equals: z.array(z.union([z.string(), z.number(), z.boolean()])) })
    .optional(),
  multiple: z.object({ min: z.number().int(), max: z.number().int() }).optional(),
  group: z.object({ size: z.number().int(), labels: z.array(z.string()) }).optional(),
  /** The group applies only while this setting holds one of the values. */
  groupWhen: z
    .object({ field: z.string(), equals: z.array(z.union([z.string(), z.number(), z.boolean()])) })
    .optional(),
  /** Each item's settings: one entry per item in the array at `field` (see `MediaSlotItems`). */
  items: z
    .object({ field: z.string(), range: z.string().optional(), length: z.string().optional() })
    .optional(),
});

export const UiHintsDtoSchema = z.object({
  groups: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        fields: z.array(z.string()),
        popovers: z
          .array(z.object({ id: z.string(), label: z.string(), fields: z.array(z.string()) }))
          .optional(),
        collapsed: z.boolean().optional(),
      }),
    )
    .optional(),
  slotActions: z
    .array(z.object({ type: z.literal('swap'), slots: z.tuple([z.string(), z.string()]), label: z.string() }))
    .optional(),
  hiddenFields: z.array(z.string()).optional(),
});

export const TemplateSummaryDtoSchema = z.object({
  id: z.string(),
  engine: z.string(),
  version: z.string(),
  name: z.string(),
  description: z.string(),
  thumbnailUrl: z.string().nullable(),
  /** `video`: one MP4; `stills`: one JPEG per slide, downloaded as a ZIP. */
  output: z.enum(TEMPLATE_OUTPUTS),
  formats: z.array(FormatSchema),
  mediaSlots: z.array(MediaSlotDtoSchema),
});
export type TemplateSummaryDto = z.infer<typeof TemplateSummaryDtoSchema>;

export const TemplateDetailDtoSchema = TemplateSummaryDtoSchema.extend({
  /** JSON Schema (draft 2020-12) of the props input, including field metadata (scope, widget...). */
  propsSchema: z.record(z.string(), z.unknown()),
  /** Fully resolved default props, without media. */
  defaults: z.record(z.string(), z.unknown()),
  ui: UiHintsDtoSchema.nullable(),
});
export type TemplateDetailDto = z.infer<typeof TemplateDetailDtoSchema>;

export const TemplateListQuerySchema = z.object({ engine: z.string().optional() });
