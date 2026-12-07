import {
  MediaAssetDtoSchema,
  StockSearchResponseSchema,
  type MediaAssetDto,
  type StockImportRequest,
  type StockProviderId,
  type StockSearchQuery,
  type StockSearchResponse,
} from '@vgen/shared';
import { getJson, postJson, type RequestOptions } from './http';

/** Stock photos and videos, through the API (keys, cache and rate limits live there). */
export const stockApi = {
  search: (
    provider: StockProviderId,
    query: StockSearchQuery,
    options: RequestOptions = {},
  ): Promise<StockSearchResponse> =>
    getJson(StockSearchResponseSchema, `/stock/${provider}/search`, {
      params: query,
      signal: options.signal,
    }),

  /**
   * Downloads the file (or a part of a video) into the media library; a repeat of a whole file
   * returns the same file. No timeout: a long video takes a while, like an upload.
   */
  import: (provider: StockProviderId, request: StockImportRequest): Promise<MediaAssetDto> =>
    postJson(MediaAssetDtoSchema, `/stock/${provider}/import`, request, { timeout: 0 }),
};
