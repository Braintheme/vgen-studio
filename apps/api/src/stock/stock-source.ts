import type { StockHitDto, StockMediaType, StockProviderId, StockSearchQuery } from '@vgen/shared';

/** A search result as a service gives it; the stock service adds the library match. */
export type StockHitDraft = Omit<StockHitDto, 'provider' | 'assetId'>;

export interface StockSearchPage {
  readonly hits: readonly StockHitDraft[];
  readonly total: number;
  readonly page: number;
  readonly pageCount: number;
}

/** The file an import downloads, and what the library keeps about it. */
export interface StockFile {
  /** Checked by the service: one of its own hosts. */
  readonly url: URL;
  /** With the dot: `.jpg`, `.mp4`. */
  readonly extension: string;
  readonly mime: string;
  /** A readable file name without the extension: `pixabay-123-sunset-beach`. */
  readonly baseName: string;
  readonly author: string;
  readonly pageUrl: string;
}

/**
 * One stock service (Pixabay; Unsplash later): search, the file of an import and a small video
 * for previews. Downloading, the preview cache, trimming and the library live in `StockService`.
 */
export interface StockSource {
  readonly id: StockProviderId;
  search(query: StockSearchQuery): Promise<StockSearchPage>;
  importFile(type: StockMediaType, id: string): Promise<StockFile>;
  /** A light rendition of a video, for a quick look (photos are shown from the service). */
  previewFile(id: string): Promise<URL>;
}

/** Every `StockSource` (a Nest provider token). */
export const STOCK_SOURCES = Symbol('STOCK_SOURCES');

/** Where the admin plays a video's preview: through the API, which serves it with `Range`. */
export const stockPreviewUrl = (provider: StockProviderId, id: string): string =>
  `/api/v1/stock/${provider}/videos/${encodeURIComponent(id)}/preview`;

/** Library files keep the kind; stock services say photo / video. */
export const kindOfStock = (type: StockMediaType): 'image' | 'video' =>
  type === 'photo' ? 'image' : 'video';
