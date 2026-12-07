import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { Inject, Injectable } from '@nestjs/common';
import {
  PIXABAY_PAGE_SIZE,
  PIXABAY_MAX_PAGE,
  type MediaAssetDto,
  type PixabayHitDto,
  type PixabayImportRequest,
  type PixabayMediaType,
  type PixabaySearchQuery,
  type PixabaySearchResponse,
  type PixabaySettingsDto,
  type UpdatePixabaySettingsRequest,
} from '@vgen/shared';
import { Redis } from 'ioredis';
import { z } from 'zod';
import {
  ConflictError,
  NotFoundError,
  UpstreamFailedError,
  ValidationFailedError,
} from '../common/errors.js';
import { TypedConfigService } from '../config/typed-config.service.js';
import { MediaService } from '../media/media.service.js';
import { REDIS } from '../redis/redis.module.js';
import { SettingsStore } from '../settings/settings.store.js';
import {
  isPixabayFileUrl,
  PixabayClient,
  type PixabayRawHit,
  type PixabayVideoFile,
} from './pixabay.client.js';

/** The `pixabay` settings group. */
const SETTINGS_KEY = 'pixabay';
const PixabaySettingsSchema = z.object({ apiKey: z.string().min(1) });

/** A video should stay sharp when its short side fills a 1080 px frame. */
const SHARP_SIDE = 1080;
const DOWNLOAD_TIMEOUT_MS = 180_000;
/** Two imports of one file at once would store it twice: the second waits for the first. */
const IMPORT_LOCK_SEC = 300;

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

export const pixabayPreviewUrl = (id: number): string => `/api/v1/pixabay/videos/${String(id)}/preview`;

/** A readable, safe file name: `pixabay-123-sunset-beach.jpg`. */
const fileNameOf = (hit: PixabayRawHit, extension: string): string => {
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
  return ['pixabay', String(hit.id), ...words].join('-') + extension;
};

const toHit = (type: PixabayMediaType, hit: PixabayRawHit, assetId: string | null): PixabayHitDto => {
  const base = { id: hit.id, type, author: hit.user, pageUrl: hit.pageURL, tags: hit.tags, assetId };
  if (type === 'video') {
    const file = importRendition(hit);
    return {
      ...base,
      thumbUrl: hit.videos?.medium?.thumbnail ?? hit.videos?.small?.thumbnail ?? '',
      previewUrl: pixabayPreviewUrl(hit.id),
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

/**
 * Pixabay photos and videos: search (cached), a quick look at a video, and import into the
 * media library (the file is then an ordinary upload that remembers its author and page).
 */
@Injectable()
export class PixabayService {
  constructor(
    private readonly client: PixabayClient,
    private readonly settings: SettingsStore,
    private readonly media: MediaService,
    private readonly config: TypedConfigService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  async getSettings(): Promise<PixabaySettingsDto> {
    const stored = await this.settings.get(SETTINGS_KEY, PixabaySettingsSchema);
    return {
      configured: stored !== null,
      apiKeyHint: stored ? stored.value.apiKey.slice(-4) : null,
      updatedAt: stored ? stored.updatedAt.toISOString() : null,
    };
  }

  /** Saves the key once Pixabay accepts it. */
  async updateSettings(request: UpdatePixabaySettingsRequest): Promise<PixabaySettingsDto> {
    await this.client.verifyKey(request.apiKey);
    await this.settings.set(SETTINGS_KEY, { apiKey: request.apiKey });
    return this.getSettings();
  }

  async clearSettings(): Promise<void> {
    await this.settings.delete(SETTINGS_KEY);
  }

  async search(query: PixabaySearchQuery): Promise<PixabaySearchResponse> {
    const page = Math.min(query.page, PIXABAY_MAX_PAGE);
    const params: Record<string, string> = {
      q: query.q,
      page: String(page),
      per_page: String(PIXABAY_PAGE_SIZE),
      safesearch: 'true',
      order: 'popular',
      ...(/[а-яё]/i.test(query.q) ? { lang: 'ru' } : {}),
      ...(query.type === 'photo' ? { image_type: 'photo' } : {}),
      ...(query.type === 'photo' && query.orientation !== 'all' ? { orientation: query.orientation } : {}),
    };
    const data = await this.client.search(await this.requireKey(), query.type, params);
    const imported = await this.media.findBySource(
      'pixabay',
      data.hits.map((hit) => String(hit.id)),
    );
    const pages = Math.min(PIXABAY_MAX_PAGE, Math.ceil(data.totalHits / PIXABAY_PAGE_SIZE));
    return {
      hits: data.hits.map((hit) => toHit(query.type, hit, imported.get(String(hit.id))?.id ?? null)),
      total: data.totalHits,
      page,
      hasMore: page < pages,
    };
  }

  /**
   * The lightest rendition of a video, streamed through: Pixabay's CDN does not reliably answer
   * range requests or allow other sites, so the browser gets it from here.
   */
  async openVideoPreview(id: number, signal: AbortSignal): Promise<{ stream: Readable; size: number }> {
    const file = previewRendition(await this.findHit('video', id));
    if (!file) throw new NotFoundError('Pixabay video', String(id));
    const response = await this.fetchFile(fileUrl(file.url), signal);
    return { stream: response.stream, size: response.size };
  }

  /** Adds a Pixabay file to the library; a file imported before is returned as it is. */
  async import(request: PixabayImportRequest): Promise<MediaAssetDto> {
    const existing = await this.findImported(request.id);
    if (existing) return existing;
    const lock = `pixabay:import:${request.type}:${String(request.id)}`;
    if ((await this.redis.set(lock, '1', 'EX', IMPORT_LOCK_SEC, 'NX')) === null) {
      throw new ConflictError('This file is being imported already: try again in a moment');
    }
    try {
      const hit = await this.findHit(request.type, request.id);
      const url = fileUrl(
        request.type === 'video' ? importRendition(hit)?.url : (hit.largeImageURL ?? hit.webformatURL),
      );
      const extension =
        request.type === 'video' ? '.mp4' : path.extname(url.pathname).toLowerCase() || '.jpg';
      const target = path.join(os.tmpdir(), `vgen-pixabay-${randomUUID()}${extension}`);
      try {
        await this.download(url, target);
        return await this.media.importFromSource(
          {
            path: target,
            originalName: fileNameOf(hit, extension),
            mime: request.type === 'video' ? 'video/mp4' : extension === '.png' ? 'image/png' : 'image/jpeg',
            size: (await stat(target)).size,
          },
          { provider: 'pixabay', id: String(hit.id), author: hit.user, pageUrl: hit.pageURL },
        );
      } finally {
        await rm(target, { force: true });
      }
    } finally {
      await this.redis.del(lock);
    }
  }

  private async findImported(id: number): Promise<MediaAssetDto | null> {
    return (await this.media.findBySource('pixabay', [String(id)])).get(String(id)) ?? null;
  }

  private async requireKey(): Promise<string> {
    const stored = await this.settings.get(SETTINGS_KEY, PixabaySettingsSchema);
    if (!stored) throw new ConflictError('Pixabay is not set up: add the API key in Settings');
    return stored.value.apiKey;
  }

  private async findHit(type: PixabayMediaType, id: number): Promise<PixabayRawHit> {
    const data = await this.client.search(await this.requireKey(), type, { id: String(id) });
    const hit = data.hits[0];
    if (!hit) throw new NotFoundError(`Pixabay ${type}`, String(id));
    return hit;
  }

  private get maxBytes(): number {
    return this.config.get('MAX_UPLOAD_MB') * 1024 * 1024;
  }

  private async fetchFile(url: URL, signal?: AbortSignal): Promise<{ stream: Readable; size: number }> {
    const timeout = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    } catch {
      throw new UpstreamFailedError('Could not get the file from Pixabay');
    }
    if (!response.ok || !response.body) {
      throw new UpstreamFailedError(`Could not get the file from Pixabay (${String(response.status)})`);
    }
    const size = Number(response.headers.get('content-length') ?? 0);
    if (size > this.maxBytes) {
      await response.body.cancel();
      throw new ValidationFailedError(
        `The file is larger than ${String(this.config.get('MAX_UPLOAD_MB'))} MB`,
      );
    }
    return { stream: Readable.fromWeb(response.body as WebReadableStream<Uint8Array>), size };
  }

  /** Downloads within the upload size limit (also when the size was not announced). */
  private async download(url: URL, target: string): Promise<void> {
    const { stream } = await this.fetchFile(url);
    let received = 0;
    stream.on('data', (chunk: Buffer) => {
      received += chunk.length;
      if (received > this.maxBytes) stream.destroy(new ValidationFailedError('The file is too large'));
    });
    await pipeline(stream, createWriteStream(target));
  }
}
