import { z } from 'zod';

/**
 * Stock photo and video services the library can import from. Each has its own settings (an
 * API key) and the same search / preview / import routes: `/stock/:provider/...`.
 */
export const STOCK_PROVIDERS = ['pixabay'] as const;
export const StockProviderIdSchema = z.enum(STOCK_PROVIDERS);
export type StockProviderId = z.infer<typeof StockProviderIdSchema>;

export const STOCK_MEDIA_TYPES = ['photo', 'video'] as const;
export const StockMediaTypeSchema = z.enum(STOCK_MEDIA_TYPES);
export type StockMediaType = z.infer<typeof StockMediaTypeSchema>;

export const STOCK_ORIENTATIONS = ['all', 'horizontal', 'vertical'] as const;
export type StockOrientation = (typeof STOCK_ORIENTATIONS)[number];

/** The shortest video fragment an import takes. */
export const STOCK_MIN_FRAGMENT_SEC = 1;

/** Pages past this are never asked for (services serve the first few hundred results). */
export const STOCK_MAX_PAGE = 100;

export const StockSearchQuerySchema = z.object({
  type: StockMediaTypeSchema,
  /** Empty: the service's popular files. */
  q: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).max(STOCK_MAX_PAGE).default(1),
  /** Photos only on services without an orientation filter for videos. */
  orientation: z.enum(STOCK_ORIENTATIONS).default('all'),
});
export type StockSearchQuery = z.infer<typeof StockSearchQuerySchema>;

export const StockHitDtoSchema = z.object({
  provider: StockProviderIdSchema,
  /** The file's id on the service (a photo and a video may share it). */
  id: z.string(),
  type: StockMediaTypeSchema,
  thumbUrl: z.string(),
  /** Photos: a larger image on the service; videos: a small rendition served by the API (seekable). */
  previewUrl: z.string(),
  /** Of the file an import downloads. */
  width: z.number().int(),
  height: z.number().int(),
  durationSec: z.number().nullable(),
  author: z.string(),
  pageUrl: z.string(),
  tags: z.string(),
  /** The whole file is in the library already (imported before; fragments do not count). */
  assetId: z.uuid().nullable(),
});
export type StockHitDto = z.infer<typeof StockHitDtoSchema>;

export const StockSearchResponseSchema = z.object({
  hits: z.array(StockHitDtoSchema),
  total: z.number().int(),
  page: z.number().int(),
  /** Pages this search can show (each service has its own page size and limit). */
  pageCount: z.number().int(),
  hasMore: z.boolean(),
});
export type StockSearchResponse = z.infer<typeof StockSearchResponseSchema>;

/** A part of a video, seconds from its start. */
export const StockFragmentSchema = z
  .object({
    startSec: z.number().min(0),
    endSec: z.number().positive(),
  })
  .refine((fragment) => fragment.endSec - fragment.startSec >= STOCK_MIN_FRAGMENT_SEC - 1e-6, {
    message: `A fragment is at least ${String(STOCK_MIN_FRAGMENT_SEC)} s long`,
    path: ['endSec'],
  });
export type StockFragment = z.infer<typeof StockFragmentSchema>;

export const StockImportRequestSchema = z
  .object({
    type: StockMediaTypeSchema,
    id: z.string().trim().min(1).max(64),
    /** Videos only: import this part instead of the whole file (saves space). */
    fragment: StockFragmentSchema.optional(),
  })
  .refine((request) => request.type === 'video' || request.fragment === undefined, {
    message: 'Only a video can be imported in part',
    path: ['fragment'],
  });
export type StockImportRequest = z.infer<typeof StockImportRequestSchema>;

/** Where an imported file came from, kept with the asset (`MediaAssetDto.source`). */
export const MediaSourceDtoSchema = z.object({
  provider: StockProviderIdSchema,
  id: z.string(),
  author: z.string(),
  pageUrl: z.string(),
  /** Set when only a part of the video was imported. */
  fragment: z.object({ startSec: z.number(), endSec: z.number() }).optional(),
});
export type MediaSourceDto = z.infer<typeof MediaSourceDtoSchema>;
