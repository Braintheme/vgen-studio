import type { MediaAssetDto } from '@vgen/shared';
import type { Redis } from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { ConflictError, ValidationFailedError } from '../common/errors.js';
import type { TypedConfigService } from '../config/typed-config.service.js';
import type { MediaService } from '../media/media.service.js';
import type { SettingsStore } from '../settings/settings.store.js';
import type { PixabayClient, PixabayRawHit } from './pixabay.client.js';
import { importRendition, PixabayService } from './pixabay.service.js';

const file = (width: number, height: number) => ({
  url: `https://cdn.pixabay.com/${String(width)}.mp4`,
  width,
  height,
  size: width * height,
});

const videoHit: PixabayRawHit = {
  id: 7,
  pageURL: 'https://pixabay.com/videos/id-7/',
  tags: 'Sunset, Beach!, sea, sky',
  user: 'author',
  duration: 12,
  videos: { tiny: file(640, 360), small: file(960, 540), medium: file(1920, 1080), large: file(3840, 2160) },
};

const photoHit: PixabayRawHit = {
  id: 8,
  pageURL: 'https://pixabay.com/photos/id-8/',
  tags: 'flower',
  user: 'someone',
  webformatURL: 'https://pixabay.com/get/small.jpg',
  largeImageURL: 'https://pixabay.com/get/large.jpg',
  imageWidth: 4000,
  imageHeight: 6000,
};

const setup = (apiKey: string | null = 'secret-key-1234') => {
  const client = {
    search: vi.fn(() => Promise.resolve({ total: 1, totalHits: 120, hits: [photoHit] })),
    verifyKey: vi.fn(() => Promise.resolve()),
  };
  const settings = {
    get: vi.fn(() =>
      Promise.resolve(apiKey ? { value: { apiKey }, updatedAt: new Date('2026-12-07T10:00:00.000Z') } : null),
    ),
    set: vi.fn(() => Promise.resolve()),
    delete: vi.fn(() => Promise.resolve()),
  };
  const media = {
    findBySource: vi.fn(() => Promise.resolve(new Map<string, MediaAssetDto>())),
    importFromSource: vi.fn(),
  };
  const redis = { set: vi.fn(() => Promise.resolve('OK')), del: vi.fn(() => Promise.resolve(1)) };
  const config = { get: vi.fn(() => 1024) };
  const service = new PixabayService(
    client as unknown as PixabayClient,
    settings as unknown as SettingsStore,
    media as unknown as MediaService,
    config as unknown as TypedConfigService,
    redis as unknown as Redis,
  );
  return { service, client, settings, media, redis };
};

describe('importRendition', () => {
  it('takes the smallest video that stays sharp in a 1080 px frame', () => {
    expect(importRendition(videoHit)?.width).toBe(1920);
    expect(importRendition({ ...videoHit, videos: { tiny: file(640, 360) } })?.width).toBe(640);
  });
});

describe('PixabayService', () => {
  it('shows only the end of the key', async () => {
    const { service } = setup();
    expect(await service.getSettings()).toEqual({
      configured: true,
      apiKeyHint: '1234',
      updatedAt: '2026-12-07T10:00:00.000Z',
    });
  });

  it('saves a key only after Pixabay accepts it', async () => {
    const { service, client, settings } = setup();
    client.verifyKey.mockRejectedValueOnce(new ValidationFailedError('bad key'));
    await expect(service.updateSettings({ apiKey: 'wrong-key' })).rejects.toThrow('bad key');
    expect(settings.set).not.toHaveBeenCalled();
    await service.updateSettings({ apiKey: 'right-key' });
    expect(settings.set).toHaveBeenCalledWith('pixabay', { apiKey: 'right-key' });
  });

  it('needs a key to search', async () => {
    const { service } = setup(null);
    await expect(
      service.search({ type: 'photo', q: '', page: 1, orientation: 'all' }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('searches with filters and marks files already in the library', async () => {
    const { service, client, media } = setup();
    media.findBySource.mockResolvedValueOnce(new Map([['8', { id: 'asset-8' } as MediaAssetDto]]));
    const result = await service.search({ type: 'photo', q: 'цветы', page: 2, orientation: 'vertical' });
    expect(client.search).toHaveBeenCalledWith(
      'secret-key-1234',
      'photo',
      expect.objectContaining({
        q: 'цветы',
        lang: 'ru',
        page: '2',
        orientation: 'vertical',
        image_type: 'photo',
      }),
    );
    expect(result).toMatchObject({ total: 120, page: 2, hasMore: true });
    expect(result.hits[0]).toMatchObject({ id: 8, assetId: 'asset-8', width: 4000, author: 'someone' });
  });

  it('streams video previews through the API', async () => {
    const { service, client } = setup();
    client.search.mockResolvedValueOnce({ total: 1, totalHits: 1, hits: [videoHit] });
    const result = await service.search({ type: 'video', q: 'sea', page: 1, orientation: 'all' });
    expect(result.hits[0]).toMatchObject({
      previewUrl: '/api/v1/pixabay/videos/7/preview',
      width: 1920,
      durationSec: 12,
      assetId: null,
    });
  });

  it('returns a file imported before without downloading it again', async () => {
    const { service, media, client } = setup();
    const existing = { id: 'asset-7' } as MediaAssetDto;
    media.findBySource.mockResolvedValueOnce(new Map([['7', existing]]));
    expect(await service.import({ type: 'video', id: 7 })).toBe(existing);
    expect(client.search).not.toHaveBeenCalled();
  });

  it('refuses a second import of the same file while one runs', async () => {
    const { service, redis } = setup();
    redis.set.mockResolvedValueOnce(null as unknown as string);
    await expect(service.import({ type: 'photo', id: 8 })).rejects.toBeInstanceOf(ConflictError);
  });
});
