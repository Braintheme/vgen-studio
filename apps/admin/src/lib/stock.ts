// Stock photo and video services in the admin: what the search shows, and video fragments.
import {
  STOCK_MIN_FRAGMENT_SEC,
  STOCK_PROVIDERS,
  type StockHitDto,
  type StockProviderId,
} from '@vgen/shared';
import { formatDuration, formatTimecode } from './format';
import type { StockTileView } from './ui-types';

export interface StockSourceInfo {
  readonly id: StockProviderId;
  /** Tab and button label. */
  readonly label: string;
  /** Under the results: who made the files and the terms. */
  readonly credit: string;
}

/** What the admin shows for each service (a new service in `STOCK_PROVIDERS` needs its entry). */
const SOURCES: Readonly<Record<StockProviderId, StockSourceInfo>> = {
  pixabay: { id: 'pixabay', label: 'Pixabay', credit: 'Photos and videos by Pixabay authors, free to use' },
};

/** Every stock service, in tab order. */
export const STOCK_SOURCES: readonly StockSourceInfo[] = STOCK_PROVIDERS.map((id) => SOURCES[id]);

/** The service a stock search starts with. */
export const DEFAULT_STOCK_PROVIDER: StockProviderId = STOCK_PROVIDERS[0];

export const isStockProvider = (value: unknown): value is StockProviderId =>
  STOCK_PROVIDERS.some((id) => id === value);

export const stockSourceOf = (id: StockProviderId): StockSourceInfo => SOURCES[id];

/** `pixabay:video:123`: a photo and a video may share an id. */
export const stockKeyOf = (hit: Pick<StockHitDto, 'provider' | 'type' | 'id'>): string =>
  `${hit.provider}:${hit.type}:${hit.id}`;

export const toStockTile = (
  hit: StockHitDto,
  state: { readonly assetId: string | null; readonly importing: boolean; readonly selected: boolean },
): StockTileView => ({
  key: stockKeyOf(hit),
  provider: hit.provider,
  id: hit.id,
  type: hit.type,
  thumbUrl: hit.thumbUrl,
  previewUrl: hit.previewUrl,
  sizeLabel: `${String(hit.width)}×${String(hit.height)}`,
  durationSec: hit.durationSec,
  durationLabel: hit.durationSec === null ? null : formatDuration(hit.durationSec),
  author: hit.author,
  pageUrl: hit.pageUrl,
  tags: hit.tags,
  assetId: state.assetId,
  importing: state.importing,
  selected: state.selected,
});

/** A fragment as `[start, end]` seconds (the trimmer's slider value). */
export type FragmentRange = readonly [number, number];

/** What the trimmer starts with: the first few seconds. */
export const DEFAULT_FRAGMENT_SEC = 5;

export const initialFragment = (durationSec: number): FragmentRange => [
  0,
  Math.max(Math.min(durationSec, DEFAULT_FRAGMENT_SEC), Math.min(durationSec, STOCK_MIN_FRAGMENT_SEC)),
];

/**
 * Keeps a fragment inside the video and at least the minimum long: the handle that moved stays
 * where it is as far as it can, the other one gives way.
 */
export const clampFragment = (
  next: FragmentRange,
  previous: FragmentRange,
  durationSec: number,
): FragmentRange => {
  const min = Math.min(STOCK_MIN_FRAGMENT_SEC, durationSec);
  let start = Math.max(0, Math.min(next[0], durationSec));
  let end = Math.max(0, Math.min(next[1], durationSec));
  if (end - start >= min) return [start, end];
  if (start !== previous[0]) {
    end = Math.min(durationSec, start + min);
    start = end - min;
  } else {
    start = Math.max(0, end - min);
    end = start + min;
  }
  return [start, end];
};

/** `0:03.0–0:08.0 · 5.0 s`. */
export const fragmentLabel = ([start, end]: FragmentRange): string =>
  `${formatTimecode(start)}–${formatTimecode(end)} · ${(end - start).toFixed(1)} s`;

/** The time under the pointer on a scrub bar (`fraction` 0..1 of its width). */
export const scrubTime = (fraction: number, durationSec: number): number =>
  Math.max(0, Math.min(1, fraction)) * Math.max(0, durationSec);
