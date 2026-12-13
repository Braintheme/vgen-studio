import { z } from 'zod';
import { MEDIA_KINDS } from '../template/media-slots.js';
import { MEDIA_ROLES } from '../render/status.js';
import { PageQuerySchema, paginated } from './pagination.js';
import { MediaSourceDtoSchema } from './stock.js';

/** Upload whitelist (by detected type, not by file extension). */
export const UPLOAD_MIME_TYPES = {
  image: ['image/jpeg', 'image/png', 'image/webp'],
  audio: ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'audio/aac'],
  video: ['video/mp4', 'video/quicktime'],
} as const;

/** A strip of evenly spaced video frames in one image (scrubbing and trimming UI). */
export const FilmstripDtoSchema = z.object({
  url: z.string(),
  frames: z.number().int().min(1),
  frameWidth: z.number().int(),
  frameHeight: z.number().int(),
  /** Time of frame `i` is `(i + 0.5) * intervalSec`. */
  intervalSec: z.number(),
});
export type FilmstripDto = z.infer<typeof FilmstripDtoSchema>;

/** Video-only details of a media asset. */
export const VideoInfoDtoSchema = z.object({
  fps: z.number(),
  hasAudio: z.boolean(),
  /** Light H.264 copy (~720 p, dense keyframes) for browser previews and scrubbing. */
  proxyUrl: z.string().nullable(),
  filmstrip: FilmstripDtoSchema.nullable(),
});
export type VideoInfoDto = z.infer<typeof VideoInfoDtoSchema>;

export const MediaAssetDtoSchema = z.object({
  id: z.uuid(),
  kind: z.enum(MEDIA_KINDS),
  role: z.enum(MEDIA_ROLES),
  originalName: z.string(),
  mime: z.string(),
  size: z.number().int(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  durationSec: z.number().nullable(),
  createdAt: z.iso.datetime(),
  /** When the photo / video was taken (EXIF, container tags); `null` when the file does not say. */
  capturedAt: z.iso.datetime().nullable(),
  /** The local day it was taken, `2026-11-16`. */
  capturedOn: z.iso.date().nullable(),
  /** Original file (supports HTTP Range). */
  url: z.string(),
  /**
   * Lightweight preview: ~1600 px WebP with EXIF orientation applied (images), a poster
   * frame of the same kind (videos).
   */
  previewUrl: z.string().nullable(),
  /**
   * Small preview for grids and slot cards: ~400 px on the short side, WebP (~20-40 KB), made
   * from the preview. `null` for files uploaded before thumbnails existed (`make media-thumbnails`).
   */
  thumbUrl: z.string().nullable(),
  /** Waveform peaks JSON (audio only), see WaveformPeaksDto. */
  peaksUrl: z.string().nullable(),
  video: VideoInfoDtoSchema.nullable(),
  /** Where a file imported from a stock service came from (author, page); null for uploads. */
  source: MediaSourceDtoSchema.nullable(),
});
export type MediaAssetDto = z.infer<typeof MediaAssetDtoSchema>;

/** Files one `POST /media` request accepts; clients upload larger selections in batches. */
export const MAX_UPLOAD_FILES_PER_REQUEST = 10;

/**
 * Bytes one `POST /media` request should carry at most: a proxy in front of the API (Cloudflare)
 * takes at most 100 MB per request. Larger files go in parts (`/media/uploads`).
 */
export const MAX_UPLOAD_BATCH_BYTES = 64 * 1024 * 1024;

/**
 * Size of one part of an upload in parts (the last part is shorter). A dropped connection costs
 * one part; small enough for a mobile network.
 */
export const UPLOAD_PART_BYTES = 8 * 1024 * 1024;

/** Starts an upload in parts: the file is then sent with `PUT /media/uploads/:id/parts/:index`. */
export const CreateUploadRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  size: z.number().int().positive(),
  /** The browser's type of the file (a hint only: the API detects the type from the content). */
  mime: z.string().max(255).default(''),
});
export type CreateUploadRequest = z.input<typeof CreateUploadRequestSchema>;

/**
 * `receiving`: parts are coming in; `processing`: all parts are in, the file is assembled and
 * processed in the background (videos: poster, proxy, filmstrip); `done`: `asset` is the new
 * file; `failed`: `error` says why.
 */
export const UPLOAD_STATUSES = ['receiving', 'processing', 'done', 'failed'] as const;
export type UploadStatus = (typeof UPLOAD_STATUSES)[number];

export const UploadDtoSchema = z.object({
  id: z.uuid(),
  fileName: z.string(),
  size: z.number().int(),
  partSize: z.number().int().positive(),
  /** Number of parts the file is sent in. */
  parts: z.number().int().positive(),
  /** Indexes of the parts the API has (0-based). */
  receivedParts: z.array(z.number().int().min(0)),
  status: z.enum(UPLOAD_STATUSES),
  asset: MediaAssetDtoSchema.nullable(),
  error: z.string().nullable(),
});
export type UploadDto = z.infer<typeof UploadDtoSchema>;

export const MEDIA_FILE_VARIANTS = ['original', 'preview', 'thumb', 'peaks', 'proxy', 'filmstrip'] as const;
export type MediaFileVariant = (typeof MEDIA_FILE_VARIANTS)[number];

export const MediaFileQuerySchema = z.object({
  variant: z.enum(MEDIA_FILE_VARIANTS).default('original'),
  /** `1` -> `Content-Disposition: attachment`. */
  download: z.stringbool().default(false),
});

export const WaveformPeaksDtoSchema = z.object({
  /** Normalized 0..1 amplitude per bucket. */
  peaks: z.array(z.number().min(0).max(1)),
  durationSec: z.number(),
});
export type WaveformPeaksDto = z.infer<typeof WaveformPeaksDtoSchema>;

// ---------------------------------------------------------------------------------------------
// Media library (the admin's "Media" page): uploaded photos and videos, their use, cleanup.

/** Kinds the library lists (music has its own page). */
export const LIBRARY_MEDIA_KINDS = ['image', 'video'] as const;
/** `newest` / `oldest`: upload time; `taken`: date taken, newest first (files without one last). */
export const MEDIA_LIBRARY_SORTS = ['newest', 'oldest', 'largest', 'taken'] as const;

/** A file's shape as shown (EXIF orientation / video rotation applied). */
export const MEDIA_ORIENTATIONS = ['horizontal', 'vertical', 'square'] as const;
export type MediaOrientation = (typeof MEDIA_ORIENTATIONS)[number];

export const MediaLibraryQuerySchema = PageQuerySchema.extend({
  kind: z.enum(LIBRARY_MEDIA_KINDS).optional(),
  sort: z.enum(MEDIA_LIBRARY_SORTS).default('newest'),
  /** Only the files of this media group. */
  groupId: z.uuid().optional(),
  /** Part of the file name (case ignored). */
  search: z.string().trim().max(200).optional(),
  /** Only the files taken on or after this day (`2026-11-16`); files without a date are left out. */
  takenFrom: z.iso.date().optional(),
  /** Only the files taken on or before this day. */
  takenTo: z.iso.date().optional(),
  orientation: z.enum(MEDIA_ORIENTATIONS).optional(),
});
export type MediaLibraryQuery = z.infer<typeof MediaLibraryQuerySchema>;

export const MediaDaysQuerySchema = z.object({
  kind: z.enum(LIBRARY_MEDIA_KINDS).optional(),
  /** Only the files of this media group. */
  groupId: z.uuid().optional(),
});
export type MediaDaysQuery = z.infer<typeof MediaDaysQuerySchema>;

/** The days photos / videos were taken on (oldest first) and how many each has: the date filter's calendar. */
export const MediaDaysSchema = z.array(z.object({ day: z.iso.date(), count: z.number().int().min(0) }));
export type MediaDays = z.infer<typeof MediaDaysSchema>;

export const MediaLibraryItemDtoSchema = MediaAssetDtoSchema.extend({
  /** Renders whose settings use this file (they keep their video; re-rendering them needs it). */
  renderCount: z.number().int().min(0),
  /** Projects whose media include the file (they keep it from "Clean up unused"). */
  projectCount: z.number().int().min(0),
  /** Media groups holding the file (they keep it from "Clean up unused" too). */
  groupCount: z.number().int().min(0),
});
export type MediaLibraryItemDto = z.infer<typeof MediaLibraryItemDtoSchema>;

export const MediaLibraryPageSchema = paginated(MediaLibraryItemDtoSchema).extend({
  /** Size of every listed file (all pages), bytes. */
  totalBytes: z.number().int().min(0),
});
export type MediaLibraryPage = z.infer<typeof MediaLibraryPageSchema>;

export const BulkDeleteMediaRequestSchema = z.object({ ids: z.array(z.uuid()).min(1).max(500) });
export type BulkDeleteMediaRequest = z.infer<typeof BulkDeleteMediaRequestSchema>;

export const BulkDeleteMediaResponseSchema = z.object({
  deleted: z.array(z.uuid()),
  failed: z.array(z.object({ id: z.uuid(), message: z.string() })),
  freedBytes: z.number().int().min(0),
});
export type BulkDeleteMediaResponse = z.infer<typeof BulkDeleteMediaResponseSchema>;

/**
 * "Delete unused files older than N days": photos and videos no render or project uses and no draft holds
 * (drafts live in the admin, which sends their files as `keepIds`). `dryRun` only counts.
 */
export const MediaCleanupRequestSchema = z.object({
  olderThanDays: z.number().int().min(0).max(3650),
  keepIds: z.array(z.uuid()).max(5000).default([]),
  dryRun: z.boolean().default(true),
});
export type MediaCleanupRequest = z.input<typeof MediaCleanupRequestSchema>;

export const MediaCleanupResponseSchema = z.object({
  count: z.number().int().min(0),
  bytes: z.number().int().min(0),
  deleted: z.boolean(),
});
export type MediaCleanupResponse = z.infer<typeof MediaCleanupResponseSchema>;

// ---------------------------------------------------------------------------------------------
// Media groups: named sets of library files (e.g. a preset's settings screenshots), used to fill
// a list slot in one go. Deleting a group keeps its files; deleting a file drops it from groups.

/** Most files one group holds (a list slot takes at most 25). */
export const MEDIA_GROUP_LIMIT = 100;

export const MediaGroupDtoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  /** In file-name order (Screenshot 1, Screenshot 2, … Screenshot 10). */
  items: z.array(MediaAssetDtoSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type MediaGroupDto = z.infer<typeof MediaGroupDtoSchema>;

const GroupNameSchema = z.string().trim().min(1).max(256);
const GroupIdsSchema = z.array(z.uuid()).max(MEDIA_GROUP_LIMIT);

export const CreateMediaGroupRequestSchema = z.object({
  name: GroupNameSchema,
  assetIds: GroupIdsSchema.min(1),
});
export type CreateMediaGroupRequest = z.infer<typeof CreateMediaGroupRequestSchema>;

export const UpdateMediaGroupRequestSchema = z
  .object({
    name: GroupNameSchema.optional(),
    addIds: GroupIdsSchema.optional(),
    removeIds: GroupIdsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');
export type UpdateMediaGroupRequest = z.infer<typeof UpdateMediaGroupRequestSchema>;
