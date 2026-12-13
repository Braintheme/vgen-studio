import {
  BulkDeleteMediaResponseSchema,
  MediaAssetDtoSchema,
  MediaCleanupResponseSchema,
  MediaLibraryPageSchema,
  MediaDaysSchema,
  type MediaDays,
  type MediaDaysQuery,
  type BulkDeleteMediaResponse,
  type MediaCleanupRequest,
  type MediaCleanupResponse,
  type MediaLibraryPage,
  type MediaLibraryQuery,
  WaveformPeaksDtoSchema,
  type MediaAssetDto,
  type WaveformPeaksDto,
} from '@vgen/shared';
import { deleteResource, getJson, postJson, type RequestOptions } from './http';
import { uploadFiles, type UploadOptions } from './media-upload';

export const mediaApi = {
  /**
   * Uploads any number of files: small ones in batches, large files and videos in parts
   * (`api/media-upload.ts`); progress covers all of them and the assets come back in file order.
   */
  upload: (files: readonly File[], options: UploadOptions = {}): Promise<MediaAssetDto[]> =>
    uploadFiles(files, options),

  get: (id: string, options: RequestOptions = {}): Promise<MediaAssetDto> =>
    getJson(MediaAssetDtoSchema, `/media/${id}`, { signal: options.signal }),

  remove: (id: string): Promise<void> => deleteResource(`/media/${id}`),

  /** The library: uploaded photos and videos with how many renders use each. */
  list: (query: MediaLibraryQuery, options: RequestOptions = {}): Promise<MediaLibraryPage> =>
    getJson(MediaLibraryPageSchema, '/media', { params: query, signal: options.signal }),

  /** The days photos / videos were taken on (oldest first), for the date filter's calendar. */
  days: (query: MediaDaysQuery, options: RequestOptions = {}): Promise<MediaDays> =>
    getJson(MediaDaysSchema, '/media/days', { params: query, signal: options.signal }),

  removeMany: (ids: readonly string[]): Promise<BulkDeleteMediaResponse> =>
    postJson(BulkDeleteMediaResponseSchema, '/media/bulk-delete', { ids }),

  /** Counts (`dryRun`) or deletes the unused photos and videos older than N days. */
  cleanup: (request: MediaCleanupRequest): Promise<MediaCleanupResponse> =>
    postJson(MediaCleanupResponseSchema, '/media/cleanup', request),

  /** `peaksUrl` from a DTO is already an absolute path, so the base URL is not prepended. */
  peaks: (peaksUrl: string, options: RequestOptions = {}): Promise<WaveformPeaksDto> =>
    getJson(WaveformPeaksDtoSchema, peaksUrl, { baseURL: '', signal: options.signal }),
};
