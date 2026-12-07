import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { MediaAssetDto } from '@vgen/shared';
import type { Redis } from 'ioredis';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '../common/errors.js';
import type { TypedConfigService } from '../config/typed-config.service.js';
import type { MediaService } from '../media/media.service.js';
import { StockPreviewCache } from './stock-preview-cache.js';
import type { StockSource } from './stock-source.js';
import { fitFragment, StockService } from './stock.service.js';

vi.mock('@vgen/media', () => ({
  probeVideo: vi.fn(() => Promise.resolve({ durationSec: 9.6 })),
  trimVideo: vi.fn((_input: string, output: string) => writeFile(output, 'part')),
}));
vi.mock('./stock-download.js', () => ({
  downloadStockFile: vi.fn((_url: URL, target: string) => writeFile(target, 'file')),
}));

const { trimVideo } = await import('@vgen/media');

const setup = () => {
  const importFile = vi.fn((type: 'photo' | 'video') =>
    Promise.resolve({
      url: new URL('https://cdn.pixabay.com/f'),
      extension: type === 'video' ? '.mp4' : '.jpg',
      mime: type === 'video' ? 'video/mp4' : 'image/jpeg',
      baseName: 'pixabay-7-sea',
      author: 'author',
      pageUrl: 'https://pixabay.com/videos/id-7/',
    }),
  );
  const source: StockSource = {
    id: 'pixabay',
    search: vi.fn(() =>
      Promise.resolve({
        hits: [
          {
            id: '8',
            type: 'photo' as const,
            thumbUrl: 't',
            previewUrl: 'p',
            width: 10,
            height: 10,
            durationSec: null,
            author: 'a',
            pageUrl: 'u',
            tags: 'x',
          },
        ],
        total: 120,
        page: 2,
        pageCount: 3,
      }),
    ),
    importFile,
    previewFile: vi.fn(() => Promise.resolve(new URL('https://cdn.pixabay.com/tiny.mp4'))),
  };
  const media = {
    findBySource: vi.fn(() => Promise.resolve(new Map<string, MediaAssetDto>())),
    importFromSource: vi.fn((file: { originalName: string }) =>
      Promise.resolve({ id: 'new', originalName: file.originalName } as MediaAssetDto),
    ),
  };
  const redis = { set: vi.fn(() => Promise.resolve('OK')), del: vi.fn(() => Promise.resolve(1)) };
  const config = { get: vi.fn(() => 1024) };
  const previews = { file: vi.fn() };
  const service = new StockService(
    [source],
    media as unknown as MediaService,
    config as unknown as TypedConfigService,
    previews as unknown as StockPreviewCache,
    redis as unknown as Redis,
  );
  return { service, importFile, media, redis };
};

describe('fitFragment', () => {
  it('keeps the fragment inside the real length, at least a second long', () => {
    expect(fitFragment({ startSec: 2, endSec: 5 }, 9.6)).toEqual({ startSec: 2, endSec: 5 });
    expect(fitFragment({ startSec: 9.4, endSec: 12 }, 9.6)).toEqual({ startSec: 8.6, endSec: 9.6 });
  });
});

describe('StockService', () => {
  it('marks files already in the library and adds the provider', async () => {
    const { service, media } = setup();
    media.findBySource.mockResolvedValueOnce(new Map([['8', { id: 'asset-8' } as MediaAssetDto]]));
    const result = await service.search('pixabay', { type: 'photo', q: '', page: 2, orientation: 'all' });
    expect(result).toMatchObject({ total: 120, page: 2, pageCount: 3, hasMore: true });
    expect(result.hits[0]).toMatchObject({ provider: 'pixabay', id: '8', assetId: 'asset-8' });
    expect(media.findBySource).toHaveBeenCalledWith('pixabay', 'image', ['8']);
  });

  it('returns a whole file imported before without downloading it again', async () => {
    const { service, media, importFile } = setup();
    const existing = { id: 'asset-7' } as MediaAssetDto;
    media.findBySource.mockResolvedValueOnce(new Map([['7', existing]]));
    expect(await service.import('pixabay', { type: 'video', id: '7' })).toBe(existing);
    expect(media.findBySource).toHaveBeenCalledWith('pixabay', 'video', ['7']);
    expect(importFile).not.toHaveBeenCalled();
  });

  it('imports a part of a video as a new file, named after the part', async () => {
    const { service, media } = setup();
    const asset = await service.import('pixabay', {
      type: 'video',
      id: '7',
      fragment: { startSec: 63.2, endSec: 68 },
    });
    // A part is never matched with a file imported before.
    expect(media.findBySource).not.toHaveBeenCalled();
    expect(vi.mocked(trimVideo).mock.calls.at(-1)?.[2]).toMatchObject({ startSec: 8.6, durationSec: 1 });
    expect(asset.originalName).toBe('pixabay-7-sea-0m08s-0m09s.mp4');
    expect(media.importFromSource).toHaveBeenCalledWith(
      expect.objectContaining({ mime: 'video/mp4' }),
      expect.objectContaining({ id: '7', fragment: { startSec: 8.6, endSec: 9.6 } }),
    );
  });

  it('imports a whole photo with its source', async () => {
    const { service, media } = setup();
    await service.import('pixabay', { type: 'photo', id: '7' });
    expect(media.importFromSource).toHaveBeenCalledWith(
      expect.objectContaining({ originalName: 'pixabay-7-sea.jpg', mime: 'image/jpeg' }),
      { provider: 'pixabay', id: '7', author: 'author', pageUrl: 'https://pixabay.com/videos/id-7/' },
    );
  });

  it('refuses a second import of the same file while one runs', async () => {
    const { service, redis } = setup();
    redis.set.mockResolvedValueOnce(null as unknown as string);
    await expect(service.import('pixabay', { type: 'photo', id: '8' })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('StockPreviewCache', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'stock-preview-test-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('downloads a preview once for requests at the same time', async () => {
    const cache = new StockPreviewCache(dir);
    const fetchTo = vi.fn((target: string) => writeFile(target, 'video'));
    const [first, second] = await Promise.all([
      cache.file('pixabay-7', fetchTo),
      cache.file('pixabay-7', fetchTo),
    ]);
    expect(fetchTo).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
    expect(await readFile(first.path, 'utf8')).toBe('video');
    await cache.file('pixabay-7', fetchTo);
    expect(fetchTo).toHaveBeenCalledTimes(1);
  });

  it('leaves nothing behind when a download fails', async () => {
    const cache = new StockPreviewCache(dir);
    const failing = async (target: string): Promise<void> => {
      await writeFile(target, 'half');
      throw new Error('network');
    };
    await expect(cache.file('pixabay-8', failing)).rejects.toThrow('network');
    const fetchTo = vi.fn((target: string) => writeFile(target, 'ok'));
    expect((await cache.file('pixabay-8', fetchTo)).size).toBe(2);
    expect(fetchTo).toHaveBeenCalledTimes(1);
  });
});
