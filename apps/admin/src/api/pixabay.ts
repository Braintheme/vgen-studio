import {
  MediaAssetDtoSchema,
  PixabaySearchResponseSchema,
  type MediaAssetDto,
  type PixabayImportRequest,
  type PixabaySearchQuery,
  type PixabaySearchResponse,
} from '@vgen/shared';
import { getJson, postJson, type RequestOptions } from './http';

/** Pixabay stock photos and videos, through the API (key, cache and rate limit live there). */
export const pixabayApi = {
  search: (query: PixabaySearchQuery, options: RequestOptions = {}): Promise<PixabaySearchResponse> =>
    getJson(PixabaySearchResponseSchema, '/pixabay/search', { params: query, signal: options.signal }),

  /**
   * Downloads the file into the media library (a repeat returns the same file). No timeout: a
   * long video takes a while to download and process, like an upload.
   */
  import: (request: PixabayImportRequest): Promise<MediaAssetDto> =>
    postJson(MediaAssetDtoSchema, '/pixabay/import', request, { timeout: 0 }),
};
