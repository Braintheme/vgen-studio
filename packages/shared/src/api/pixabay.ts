import { z } from 'zod';

export const PIXABAY_MEDIA_TYPES = ['photo', 'video'] as const;
export const PixabayMediaTypeSchema = z.enum(PIXABAY_MEDIA_TYPES);
export type PixabayMediaType = z.infer<typeof PixabayMediaTypeSchema>;

export const PIXABAY_ORIENTATIONS = ['all', 'horizontal', 'vertical'] as const;

/** Results per page; Pixabay returns at most 500 results per query. */
export const PIXABAY_PAGE_SIZE = 40;
export const PIXABAY_MAX_PAGE = Math.ceil(500 / PIXABAY_PAGE_SIZE);

export const PixabaySearchQuerySchema = z.object({
  type: PixabayMediaTypeSchema,
  /** Empty: Pixabay's popular files. Cyrillic queries are searched in Russian. */
  q: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).max(PIXABAY_MAX_PAGE).default(1),
  /** Photos only (Pixabay has no orientation filter for videos). */
  orientation: z.enum(PIXABAY_ORIENTATIONS).default('all'),
});
export type PixabaySearchQuery = z.infer<typeof PixabaySearchQuerySchema>;

export const PixabayHitDtoSchema = z.object({
  id: z.number().int(),
  type: PixabayMediaTypeSchema,
  thumbUrl: z.string(),
  /** Photos: a larger image on Pixabay; videos: a small rendition streamed through the API. */
  previewUrl: z.string(),
  /** Of the file an import downloads. */
  width: z.number().int(),
  height: z.number().int(),
  durationSec: z.number().nullable(),
  author: z.string(),
  pageUrl: z.string(),
  tags: z.string(),
  /** Already in the library (imported before). */
  assetId: z.uuid().nullable(),
});
export type PixabayHitDto = z.infer<typeof PixabayHitDtoSchema>;

export const PixabaySearchResponseSchema = z.object({
  hits: z.array(PixabayHitDtoSchema),
  total: z.number().int(),
  page: z.number().int(),
  hasMore: z.boolean(),
});
export type PixabaySearchResponse = z.infer<typeof PixabaySearchResponseSchema>;

export const PixabayImportRequestSchema = z.object({
  type: PixabayMediaTypeSchema,
  id: z.number().int().positive(),
});
export type PixabayImportRequest = z.infer<typeof PixabayImportRequestSchema>;

/** Where an imported file came from, kept with the asset (`MediaAssetDto.source`). */
export const MediaSourceDtoSchema = z.object({
  provider: z.literal('pixabay'),
  id: z.string(),
  author: z.string(),
  pageUrl: z.string(),
});
export type MediaSourceDto = z.infer<typeof MediaSourceDtoSchema>;
