import { ColorSchema } from '@vgen/shared';
import { z } from 'zod';

/** How the call to action comes in. */
export const CTA_ENTRANCES = ['cut', 'slice', 'pop'] as const;

/**
 * The look of the two-tone call to action ("COMMENT" over a sliced "PRESET", references/4):
 * flat params, so templates keep them where `preset-flip` stored them.
 */
export const ctaStyleFields = () => ({
  ctaTopColor: ColorSchema.default('#39e4de').meta({ title: 'Big word: top colour' }),
  ctaBottomColor: ColorSchema.default('#f9ad14').meta({ title: 'Big word: bottom colour' }),
  ctaLeadColor: ColorSchema.default('#ffffff').meta({ title: 'First line colour' }),
  ctaSize: z
    .number()
    .min(0.6)
    .max(1.5)
    .default(1)
    .meta({ title: 'Call to action size', widget: 'slider', step: 0.05, unit: '×' }),
  ctaGrain: z.boolean().default(true).meta({ title: 'Grain in the bottom colour', widget: 'switch' }),
  ctaShadow: z.boolean().default(true).meta({ title: 'Shadow', widget: 'switch' }),
  ctaEntrance: z
    .enum(CTA_ENTRANCES)
    .default('cut')
    .meta({
      title: 'Call to action entrance',
      widget: 'segmented',
      optionLabels: { cut: 'Cut', slice: 'Slice in', pop: 'Pop' },
    }),
});

type CtaFields = ReturnType<typeof ctaStyleFields>;

/** The call to action's look, as stored. */
export type CtaStyle = { readonly [K in keyof CtaFields]: z.output<CtaFields[K]> };
