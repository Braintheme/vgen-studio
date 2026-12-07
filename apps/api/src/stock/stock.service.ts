import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { Inject, Injectable } from '@nestjs/common';
import { probeVideo, trimVideo } from '@vgen/media';
import {
  STOCK_MIN_FRAGMENT_SEC,
  type MediaAssetDto,
  type MediaSourceDto,
  type StockFragment,
  type StockImportRequest,
  type StockMediaType,
  type StockProviderId,
  type StockSearchQuery,
  type StockSearchResponse,
} from '@vgen/shared';
import { Redis } from 'ioredis';
import { AppError, ConflictError, NotFoundError, ValidationFailedError } from '../common/errors.js';
import { parseRange, type RangeResult } from '../common/range.js';
import { TypedConfigService } from '../config/typed-config.service.js';
import { MediaService } from '../media/media.service.js';
import { REDIS } from '../redis/redis.module.js';
import { downloadStockFile } from './stock-download.js';
import { StockPreviewCache } from './stock-preview-cache.js';
import { kindOfStock, STOCK_SOURCES, type StockSource } from './stock-source.js';

/** Two imports of one file at once would store it twice: the second waits for the first. */
const IMPORT_LOCK_SEC = 300;

export interface StockPreviewFile {
  readonly stream: Readable;
  readonly size: number;
  readonly range: Exclude<RangeResult, 'unsatisfiable'>;
}

/** `63.5` → `1m03s` (file names of fragments). */
const stamp = (seconds: number): string => {
  const whole = Math.floor(seconds);
  return `${String(Math.floor(whole / 60))}m${String(whole % 60).padStart(2, '0')}s`;
};

const round3 = (value: number): number => Math.round(value * 1000) / 1000;

/** The fragment inside the video's real length (the service's duration is rounded). */
export const fitFragment = (fragment: StockFragment, durationSec: number): StockFragment => {
  const endSec = Math.min(fragment.endSec, durationSec);
  const startSec = Math.max(0, Math.min(fragment.startSec, endSec - STOCK_MIN_FRAGMENT_SEC));
  return { startSec: round3(startSec), endSec: round3(endSec) };
};

/**
 * Stock photos and videos from any registered service: search (files already in the library
 * marked), video previews the browser can seek in, and import into the library: the whole file
 * (once: a repeat returns the same file) or a part of a video (a new file each time).
 */
@Injectable()
export class StockService {
  private readonly sources: ReadonlyMap<StockProviderId, StockSource>;

  constructor(
    @Inject(STOCK_SOURCES) sources: readonly StockSource[],
    private readonly media: MediaService,
    private readonly config: TypedConfigService,
    private readonly previews: StockPreviewCache,
    @Inject(REDIS) private readonly redis: Redis,
  ) {
    this.sources = new Map(sources.map((source) => [source.id, source]));
  }

  async search(provider: StockProviderId, query: StockSearchQuery): Promise<StockSearchResponse> {
    const result = await this.source(provider).search(query);
    const imported = await this.media.findBySource(
      provider,
      kindOfStock(query.type),
      result.hits.map((hit) => hit.id),
    );
    return {
      hits: result.hits.map((hit) => ({ ...hit, provider, assetId: imported.get(hit.id)?.id ?? null })),
      total: result.total,
      page: result.page,
      pageCount: result.pageCount,
      hasMore: result.page < result.pageCount,
    };
  }

  /** A video's preview from the disk cache, whole or the asked byte range. */
  async openPreview(
    provider: StockProviderId,
    id: string,
    rangeHeader: string | undefined,
  ): Promise<StockPreviewFile> {
    const source = this.source(provider);
    const key = `${provider}-${id.replace(/[^a-z0-9]+/gi, '-')}`;
    const file = await this.previews.file(key, async (target) => {
      await downloadStockFile(await source.previewFile(id), target, {
        maxBytes: this.maxBytes,
        label: provider,
      });
    });
    const range = parseRange(rangeHeader, file.size);
    if (range === 'unsatisfiable') {
      throw new AppError('RANGE_NOT_SATISFIABLE', 416, `Range not satisfiable (size ${String(file.size)})`);
    }
    return {
      stream: createReadStream(file.path, range ? { start: range.start, end: range.end } : undefined),
      size: file.size,
      range,
    };
  }

  async import(provider: StockProviderId, request: StockImportRequest): Promise<MediaAssetDto> {
    const source = this.source(provider);
    if (!request.fragment) {
      const existing = await this.findWhole(provider, request.type, request.id);
      if (existing) return existing;
    }
    const part = request.fragment
      ? `${String(request.fragment.startSec)}-${String(request.fragment.endSec)}`
      : 'whole';
    const lock = `stock:import:${provider}:${request.type}:${request.id}:${part}`;
    if ((await this.redis.set(lock, '1', 'EX', IMPORT_LOCK_SEC, 'NX')) === null) {
      throw new ConflictError('This file is being imported already: try again in a moment');
    }
    const temp = path.join(os.tmpdir(), `vgen-stock-${randomUUID()}`);
    /** Temp files to remove at the end. */
    const files: string[] = [];
    try {
      const file = await source.importFile(request.type, request.id);
      const download = `${temp}${file.extension}`;
      files.push(download);
      await downloadStockFile(file.url, download, { maxBytes: this.maxBytes, label: provider });
      const base: MediaSourceDto = { provider, id: request.id, author: file.author, pageUrl: file.pageUrl };
      if (!request.fragment) {
        return await this.ingest(download, `${file.baseName}${file.extension}`, file.mime, base);
      }
      const info = await probeVideo(download);
      if (!info) throw new ValidationFailedError(`${provider} sent a file that is not a video`);
      const fragment = fitFragment(request.fragment, info.durationSec);
      const trimmed = `${temp}-part.mp4`;
      files.push(trimmed);
      await trimVideo(download, trimmed, {
        startSec: fragment.startSec,
        durationSec: fragment.endSec - fragment.startSec,
      });
      return await this.ingest(
        trimmed,
        `${file.baseName}-${stamp(fragment.startSec)}-${stamp(fragment.endSec)}.mp4`,
        'video/mp4',
        { ...base, fragment },
      );
    } finally {
      await Promise.all(files.map((file) => rm(file, { force: true })));
      await this.redis.del(lock);
    }
  }

  private async ingest(
    filePath: string,
    originalName: string,
    mime: string,
    source: MediaSourceDto,
  ): Promise<MediaAssetDto> {
    const { size } = await stat(filePath);
    return this.media.importFromSource({ path: filePath, originalName, mime, size }, source);
  }

  private async findWhole(
    provider: StockProviderId,
    type: StockMediaType,
    id: string,
  ): Promise<MediaAssetDto | null> {
    return (await this.media.findBySource(provider, kindOfStock(type), [id])).get(id) ?? null;
  }

  private source(provider: StockProviderId): StockSource {
    const source = this.sources.get(provider);
    if (!source) throw new NotFoundError('Stock service', provider);
    return source;
  }

  private get maxBytes(): number {
    return this.config.get('MAX_UPLOAD_MB') * 1024 * 1024;
  }
}
