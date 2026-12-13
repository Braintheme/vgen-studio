import { randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import type { CreateUploadRequest, UploadDto, UploadStatus } from '@vgen/shared';
import { AppError, ConflictError, NotFoundError, ValidationFailedError } from '../common/errors.js';
import { MediaService } from './media.service.js';

export const UPLOADS_OPTIONS = Symbol('UPLOADS_OPTIONS');

export interface UploadsOptions {
  /** Folder of the uploads in progress (one subfolder each). */
  readonly root: string;
  readonly partSize: number;
  /** Largest file accepted, bytes. */
  readonly maxBytes: number;
}

/** What is kept on disk for an upload (`meta.json` in its folder). */
interface UploadMeta {
  readonly id: string;
  readonly fileName: string;
  readonly size: number;
  readonly mime: string;
  readonly partSize: number;
  readonly parts: number;
  readonly status: UploadStatus;
  readonly assetId: string | null;
  readonly error: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

const HOUR_MS = 60 * 60 * 1000;
/** An upload that gets no part for this long is abandoned and removed. */
const ABANDONED_AFTER_MS = 24 * HOUR_MS;
/** A finished upload's status stays readable this long (the client polls it). */
const FINISHED_KEPT_MS = HOUR_MS;
const CLEANUP_EVERY_MS = HOUR_MS;

const META = 'meta.json';
const ASSEMBLED = 'file';
const PART = /^part-(\d+)$/;
const partName = (index: number): string => `part-${String(index)}`;

/** Passes bytes through and fails once more than `limit` went by. */
const byteLimit = (limit: number, counter: { bytes: number }): Transform =>
  new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      counter.bytes += chunk.length;
      if (counter.bytes > limit) {
        callback(new ValidationFailedError(`The part is larger than ${String(limit)} bytes`));
        return;
      }
      callback(null, chunk);
    },
  });

/**
 * Uploads in parts, for files a proxy would not take in one request (Cloudflare: 100 MB a
 * request, ~100 s for an answer). The client starts an upload, sends its parts (a part can be
 * sent again), then completes it; the file is assembled and processed in the background, one
 * upload at a time, and the client reads the status. State lives on disk, next to the parts.
 */
@Injectable()
export class MediaUploadsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaUploadsService.name);
  /** Uploads being assembled or processed by this process. */
  private readonly active = new Set<string>();
  /** Processing runs one upload at a time (video processing is heavy). */
  private queue: Promise<void> = Promise.resolve();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly media: MediaService,
    @Inject(UPLOADS_OPTIONS) private readonly options: UploadsOptions,
  ) {}

  async onModuleInit(): Promise<void> {
    await mkdir(this.options.root, { recursive: true });
    await this.failInterrupted();
    await this.cleanup();
    this.timer = setInterval(() => {
      void this.cleanup();
    }, CLEANUP_EVERY_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async create(request: CreateUploadRequest): Promise<UploadDto> {
    if (request.size > this.options.maxBytes) {
      throw new AppError(
        'PAYLOAD_TOO_LARGE',
        413,
        `"${request.fileName}" is larger than ${String(Math.round(this.options.maxBytes / 1024 / 1024))} MB`,
      );
    }
    const now = new Date().toISOString();
    const meta: UploadMeta = {
      id: randomUUID(),
      fileName: request.fileName,
      size: request.size,
      mime: request.mime ?? '',
      partSize: this.options.partSize,
      parts: Math.ceil(request.size / this.options.partSize),
      status: 'receiving',
      assetId: null,
      error: null,
      createdAt: now,
      updatedAt: now,
    };
    await mkdir(this.dir(meta.id), { recursive: true });
    await this.writeMeta(meta);
    return this.toDto(meta, []);
  }

  /**
   * Stores one part (sending a part again replaces it). `declaredLength` is the request's
   * `Content-Length`, checked before anything is read.
   */
  async putPart(id: string, index: number, body: Readable, declaredLength: number | null): Promise<void> {
    const meta = await this.requireMeta(id);
    if (meta.status !== 'receiving') {
      throw new ConflictError(`Upload "${id}" is ${meta.status}: it takes no more parts`);
    }
    if (index < 0 || index >= meta.parts) {
      throw new ValidationFailedError(`Part ${String(index)} is out of range (0-${String(meta.parts - 1)})`);
    }
    const expected = index === meta.parts - 1 ? meta.size - index * meta.partSize : meta.partSize;
    if (declaredLength !== null && declaredLength !== expected) {
      throw new ValidationFailedError(
        `Part ${String(index)} must be ${String(expected)} bytes, not ${String(declaredLength)}`,
      );
    }
    const target = path.join(this.dir(id), partName(index));
    const temp = `${target}.${randomUUID()}.tmp`;
    const counter = { bytes: 0 };
    try {
      await pipeline(body, byteLimit(expected, counter), createWriteStream(temp));
      if (counter.bytes !== expected) {
        throw new ValidationFailedError(
          `Part ${String(index)} must be ${String(expected)} bytes, got ${String(counter.bytes)}`,
        );
      }
      // The rename also renews the folder's time: the cleanup reads activity from it.
      await rename(temp, target);
    } finally {
      await rm(temp, { force: true });
    }
  }

  /** All parts are in: assembly and processing start in the background. Safe to call again. */
  async complete(id: string): Promise<UploadDto> {
    if (this.active.has(id)) return this.get(id);
    this.active.add(id);
    let meta: UploadMeta;
    let received: number[];
    try {
      meta = await this.requireMeta(id);
      received = await this.receivedParts(id);
      const missing = Array.from({ length: meta.parts }, (_, index) => index).filter(
        (index) => !received.includes(index),
      );
      if (meta.status === 'receiving' && missing.length > 0) {
        throw new ConflictError(`Upload "${id}" misses parts ${missing.join(', ')}`);
      }
    } catch (error) {
      this.active.delete(id);
      throw error;
    }
    if (meta.status !== 'receiving') {
      this.active.delete(id);
      return this.toDto(meta, received);
    }
    const processing: UploadMeta = { ...meta, status: 'processing', updatedAt: new Date().toISOString() };
    await this.writeMeta(processing);
    this.queue = this.queue.then(() => this.process(processing));
    return this.toDto(processing, received);
  }

  async get(id: string): Promise<UploadDto> {
    const meta = await this.requireMeta(id);
    return this.toDto(meta, await this.receivedParts(id));
  }

  /** Drops an upload and its parts (not while it is being processed). */
  async cancel(id: string): Promise<void> {
    const meta = await this.requireMeta(id);
    if (meta.status === 'processing') {
      throw new ConflictError(`Upload "${id}" is being processed`);
    }
    await rm(this.dir(id), { recursive: true, force: true });
  }

  /** Removes abandoned uploads and old finished ones. */
  async cleanup(now = Date.now()): Promise<number> {
    let removed = 0;
    for (const id of await this.ids()) {
      if (this.active.has(id)) continue;
      const meta = await this.readMeta(id);
      const changed = Math.max(meta ? Date.parse(meta.updatedAt) : 0, await this.dirTime(id));
      const age = now - changed;
      const keep =
        meta?.status === 'processing'
          ? true
          : meta?.status === 'done' || meta?.status === 'failed'
            ? age < FINISHED_KEPT_MS
            : age < ABANDONED_AFTER_MS;
      if (keep) continue;
      await rm(this.dir(id), { recursive: true, force: true });
      removed += 1;
    }
    if (removed > 0) this.logger.log(`uploads cleanup: ${String(removed)} removed`);
    return removed;
  }

  /** Uploads left `processing` by an earlier run of the API (a restart) cannot finish. */
  private async failInterrupted(): Promise<void> {
    for (const id of await this.ids()) {
      const meta = await this.readMeta(id);
      if (meta?.status !== 'processing' || this.active.has(id)) continue;
      await this.finish(meta, { error: 'The server restarted while processing the file; upload it again' });
    }
  }

  private async process(meta: UploadMeta): Promise<void> {
    const file = path.join(this.dir(meta.id), ASSEMBLED);
    try {
      await this.assemble(meta, file);
      const [asset] = await this.media.upload([
        { path: file, originalName: meta.fileName, mime: meta.mime, size: meta.size },
      ]);
      await this.finish(meta, { assetId: asset?.id ?? null });
    } catch (error) {
      if (!(error instanceof AppError)) {
        this.logger.error(
          `upload ${meta.id} failed: ${error instanceof Error ? error.stack : String(error)}`,
        );
      }
      await this.finish(meta, {
        error: error instanceof AppError ? error.message : 'Could not process the file',
      });
    } finally {
      await rm(file, { force: true });
      this.active.delete(meta.id);
    }
  }

  /** Joins the parts into one file, removing each part once it is copied (disk use stays ~1×). */
  private async assemble(meta: UploadMeta, file: string): Promise<void> {
    const out = createWriteStream(file);
    try {
      for (let index = 0; index < meta.parts; index += 1) {
        const part = path.join(this.dir(meta.id), partName(index));
        await pipeline(createReadStream(part), out, { end: false });
        await rm(part, { force: true });
      }
    } finally {
      await new Promise<void>((resolve, reject) => {
        out.end((error?: Error | null) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }
    const { size } = await stat(file);
    if (size !== meta.size) {
      throw new ValidationFailedError(`The file is ${String(size)} bytes, ${String(meta.size)} expected`);
    }
  }

  private async finish(
    meta: UploadMeta,
    result: { readonly assetId?: string | null; readonly error?: string },
  ): Promise<void> {
    await this.writeMeta({
      ...meta,
      status: result.error === undefined ? 'done' : 'failed',
      assetId: result.assetId ?? null,
      error: result.error ?? null,
      updatedAt: new Date().toISOString(),
    });
  }

  private async toDto(meta: UploadMeta, receivedParts: readonly number[]): Promise<UploadDto> {
    return {
      id: meta.id,
      fileName: meta.fileName,
      size: meta.size,
      partSize: meta.partSize,
      parts: meta.parts,
      receivedParts: [...receivedParts],
      status: meta.status,
      asset: meta.status === 'done' && meta.assetId ? await this.media.get(meta.assetId) : null,
      error: meta.error,
    };
  }

  private dir(id: string): string {
    return path.join(this.options.root, id);
  }

  private async ids(): Promise<string[]> {
    const entries = await readdir(this.options.root, { withFileTypes: true }).catch(() => []);
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  }

  private async dirTime(id: string): Promise<number> {
    return (await stat(this.dir(id)).catch(() => null))?.mtimeMs ?? 0;
  }

  private async receivedParts(id: string): Promise<number[]> {
    const names = await readdir(this.dir(id)).catch(() => []);
    return names
      .map((name) => PART.exec(name)?.[1])
      .filter((index): index is string => index !== undefined)
      .map(Number)
      .sort((a, b) => a - b);
  }

  private async readMeta(id: string): Promise<UploadMeta | null> {
    try {
      return JSON.parse(await readFile(path.join(this.dir(id), META), 'utf8')) as UploadMeta;
    } catch {
      return null;
    }
  }

  private async requireMeta(id: string): Promise<UploadMeta> {
    const meta = await this.readMeta(id);
    if (!meta) throw new NotFoundError('Upload', id);
    return meta;
  }

  /** Written to a temp file and renamed, so a reader never sees half a file. */
  private async writeMeta(meta: UploadMeta): Promise<void> {
    const file = path.join(this.dir(meta.id), META);
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(meta));
    await rename(temp, file);
  }
}
