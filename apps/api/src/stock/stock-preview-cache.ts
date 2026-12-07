import { randomUUID } from 'node:crypto';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Logger } from '@nestjs/common';

/** A preview is kept this long after it was fetched. */
const KEEP_MS = 24 * 60 * 60 * 1000;
const PRUNE_EVERY_MS = 60 * 60 * 1000;

export const STOCK_PREVIEW_DIR = path.join(os.tmpdir(), 'vgen-stock-previews');

export interface CachedPreview {
  readonly path: string;
  readonly size: number;
}

/**
 * Video previews kept on disk for a day, so the browser can seek in them (`Range`): stock CDNs
 * do not answer range requests reliably. Requests for one video share one download; a failed
 * download leaves nothing behind. The folder is in the temp dir (gone on a restart).
 * Built by `StockModule` (the folder is a constructor argument).
 */
export class StockPreviewCache {
  private readonly logger = new Logger(StockPreviewCache.name);
  private readonly pending = new Map<string, Promise<void>>();
  private lastPrune = 0;

  constructor(private readonly dir: string) {}

  /** The cached file for `key` (`[a-z0-9-]`), fetched by `fetchTo` the first time. */
  async file(key: string, fetchTo: (target: string) => Promise<void>): Promise<CachedPreview> {
    const target = path.join(this.dir, `${key}.mp4`);
    const cached = await stat(target).catch(() => null);
    if (cached) return { path: target, size: cached.size };
    let job = this.pending.get(key);
    if (!job) {
      job = this.fill(target, fetchTo).finally(() => this.pending.delete(key));
      this.pending.set(key, job);
    }
    await job;
    return { path: target, size: (await stat(target)).size };
  }

  private async fill(target: string, fetchTo: (target: string) => Promise<void>): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    const part = `${target}.${randomUUID()}.part`;
    try {
      await fetchTo(part);
      await rename(part, target);
    } finally {
      await rm(part, { force: true });
    }
    void this.prune();
  }

  /** Drops previews older than a day (at most once an hour). */
  private async prune(): Promise<void> {
    const now = Date.now();
    if (now - this.lastPrune < PRUNE_EVERY_MS) return;
    this.lastPrune = now;
    try {
      for (const name of await readdir(this.dir)) {
        const file = path.join(this.dir, name);
        const info = await stat(file).catch(() => null);
        if (info && now - info.mtimeMs > KEEP_MS) await rm(file, { force: true });
      }
    } catch (error) {
      this.logger.warn(`Could not prune stock previews: ${String(error)}`);
    }
  }
}
