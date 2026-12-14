import { z } from 'zod';

/** What the owner sells and makes videos for; templates with a `product` field let a video pick one. */
export const ProductDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  /** As shown to buyers, e.g. "$9.50"; empty = not given. */
  price: z.string(),
  /** The product's page; empty = not given. */
  url: z.string(),
  /** Free notes for writing the videos: audience, facts, ideas, what not to say. */
  notes: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type ProductDto = z.infer<typeof ProductDtoSchema>;

export const MAX_PRODUCT_NAME = 256;
export const MAX_PRODUCT_PRICE = 32;
export const MAX_PRODUCT_NOTES = 8000;

/** The admin shows it as a link, so only web addresses. */
const ProductUrlSchema = z
  .string()
  .trim()
  .pipe(
    z.union([
      z.literal(''),
      z.url({ protocol: /^https?$/, error: 'Enter a full link: https://…' }).max(2048),
    ]),
  );

const NameSchema = z.string().trim().min(1).max(MAX_PRODUCT_NAME);
const PriceSchema = z.string().trim().max(MAX_PRODUCT_PRICE);
const NotesSchema = z.string().trim().max(MAX_PRODUCT_NOTES);

export const CreateProductRequestSchema = z.object({
  name: NameSchema,
  price: PriceSchema.default(''),
  url: ProductUrlSchema.default(''),
  notes: NotesSchema.default(''),
});
export type CreateProductRequest = z.input<typeof CreateProductRequestSchema>;

export const UpdateProductRequestSchema = z
  .object({
    name: NameSchema.optional(),
    price: PriceSchema.optional(),
    url: ProductUrlSchema.optional(),
    notes: NotesSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');
export type UpdateProductRequest = z.infer<typeof UpdateProductRequestSchema>;
