import path from 'node:path';
import { Injectable } from '@nestjs/common';
import type { StockMediaType, StockSearchQuery } from '@vgen/shared';
import { NotFoundError, UpstreamFailedError } from '../common/errors.js';
import {
  stockPreviewUrl,
  type StockFile,
  type StockHitDraft,
  type StockSearchPage,
  type StockSource,
} from '../stock/stock-source.js';
import {
  isPixabayFileUrl,
  PixabayClient,
  type PixabayRawHit,
  type PixabayVideoFile,
} from './pixabay.client.js';
import { PixabaySettingsService } from './pixabay-settings.service.js';

/** Results per page; Pixabay returns at most 500 results per query. */
export const PIXABAY_PAGE_SIZE = 40;
export const PIXABAY_MAX_PAGE = Math.ceil(500 / PIXABAY_PAGE_SIZE);

/** A video should stay sharp when its short side fills a 1080 px frame. */
const SHARP_SIDE = 1080;
const RENDITIONS = ['tiny', 'small', 'medium', 'large'] as const;

const renditions = (hit: PixabayRawHit): PixabayVideoFile[] =>
  RENDITIONS.flatMap((name) => {
    const file = hit.videos?.[name];
    return file?.url ? [file] : [];
  });

/** The smallest rendition that stays sharp in a 1080 px frame, else the largest. */
export const importRendition = (hit: PixabayRawHit): PixabayVideoFile | null => {
  const files = renditions(hit).sort((a, b) => a.width * a.height - b.width * b.height);
  return files.find((file) => Math.min(file.width, file.height) >= SHARP_SIDE) ?? files.at(-1) ?? null;
};

/** The lightest rendition, for a quick look. */
const previewRendition = (hit: PixabayRawHit): PixabayVideoFile | null =>
  renditions(hit).sort((a, b) => (a.size || a.width * a.height) - (b.size || b.width * b.height))[0] ?? null;

/** A readable, safe file name without the extension: `pixabay-123-sunset-beach`. */
const baseNameOf = (hit: PixabayRawHit): string => {
  const words = hit.tags
    .toLowerCase()
    .split(',')
    .map((tag) =>
      tag
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
    )
    .filter(Boolean)
    .slice(0, 3);
  return ['pixabay', String(hit.id), ...words].join('-');
};

const toHit = (type: StockMediaType, hit: PixabayRawHit): StockHitDraft => {
  const base = { id: String(hit.id), type, author: hit.user, pageUrl: hit.pageURL, tags: hit.tags };
  if (type === 'video') {
    const file = importRendition(hit);
    return {
      ...base,
      thumbUrl: hit.videos?.medium?.thumbnail ?? hit.videos?.small?.thumbnail ?? '',
      previewUrl: stockPreviewUrl('pixabay', String(hit.id)),
      width: Math.round(file?.width ?? 0),
      height: Math.round(file?.height ?? 0),
      durationSec: hit.duration ?? null,
    };
  }
  return {
    ...base,
    thumbUrl: hit.webformatURL ?? '',
    previewUrl: hit.largeImageURL ?? hit.webformatURL ?? '',
    width: Math.round(hit.imageWidth ?? 0),
    height: Math.round(hit.imageHeight ?? 0),
    durationSec: null,
  };
};

/** A file on Pixabay's hosts, checked before anything is fetched from it. */
const fileUrl = (raw: string | undefined): URL => {
  const url = raw ? URL.parse(raw) : null;
  if (!url || !isPixabayFileUrl(url))
    throw new UpstreamFailedError('Pixabay gave an unexpected file address');
  return url;
};

/** Pixabay as a stock source: photos come at its largest size open to API keys (~1280 px). */
@Injectable()
export class PixabayProvider implements StockSource {
  readonly id = 'pixabay' as const;

  constructor(
    private readonly client: PixabayClient,
    private readonly settings: PixabaySettingsService,
  ) {}

  async search(query: StockSearchQuery): Promise<StockSearchPage> {
    const page = Math.min(query.page, PIXABAY_MAX_PAGE);
    const params: Record<string, string> = {
      q: query.q,
      page: String(page),
      per_page: String(PIXABAY_PAGE_SIZE),
      safesearch: 'true',
      order: 'popular',
      // Cyrillic queries are searched in Russian.
      ...(/[а-яё]/i.test(query.q) ? { lang: 'ru' } : {}),
      ...(query.type === 'photo' ? { image_type: 'photo' } : {}),
      // Pixabay has no orientation filter for videos.
      ...(query.type === 'photo' && query.orientation !== 'all' ? { orientation: query.orientation } : {}),
    };
    const data = await this.client.search(await this.settings.requireKey(), query.type, params);
    return {
      hits: data.hits.map((hit) => toHit(query.type, hit)),
      total: data.totalHits,
      page,
      pageCount: Math.max(1, Math.min(PIXABAY_MAX_PAGE, Math.ceil(data.totalHits / PIXABAY_PAGE_SIZE))),
    };
  }

  async importFile(type: StockMediaType, id: string): Promise<StockFile> {
    const hit = await this.findHit(type, id);
    const url = fileUrl(
      type === 'video' ? importRendition(hit)?.url : (hit.largeImageURL ?? hit.webformatURL),
    );
    const extension = type === 'video' ? '.mp4' : path.extname(url.pathname).toLowerCase() || '.jpg';
    return {
      url,
      extension,
      mime: type === 'video' ? 'video/mp4' : extension === '.png' ? 'image/png' : 'image/jpeg',
      baseName: baseNameOf(hit),
      author: hit.user,
      pageUrl: hit.pageURL,
    };
  }

  async previewFile(id: string): Promise<URL> {
    const file = previewRendition(await this.findHit('video', id));
    if (!file) throw new NotFoundError('Pixabay video', id);
    return fileUrl(file.url);
  }

  private async findHit(type: StockMediaType, id: string): Promise<PixabayRawHit> {
    if (!/^\d+$/.test(id)) throw new NotFoundError(`Pixabay ${type}`, id);
    const data = await this.client.search(await this.settings.requireKey(), type, { id });
    const hit = data.hits[0];
    if (!hit) throw new NotFoundError(`Pixabay ${type}`, id);
    return hit;
  }
}
