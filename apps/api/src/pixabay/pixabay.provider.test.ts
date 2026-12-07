import { describe, expect, it, vi } from 'vitest';
import { ConflictError, NotFoundError, ValidationFailedError } from '../common/errors.js';
import type { SettingsStore } from '../settings/settings.store.js';
import type { PixabayClient, PixabayRawHit } from './pixabay.client.js';
import { importRendition, PixabayProvider } from './pixabay.provider.js';
import { PixabaySettingsService } from './pixabay-settings.service.js';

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
  largeImageURL: 'https://pixabay.com/get/large.png',
  imageWidth: 4000,
  imageHeight: 6000,
};

const setup = (apiKey: string | null = 'secret-key-1234') => {
  const client = {
    search: vi.fn(() => Promise.resolve({ total: 1, totalHits: 120, hits: [photoHit] })),
    verifyKey: vi.fn(() => Promise.resolve()),
  };
  const store = {
    get: vi.fn(() =>
      Promise.resolve(apiKey ? { value: { apiKey }, updatedAt: new Date('2026-12-07T10:00:00.000Z') } : null),
    ),
    set: vi.fn(() => Promise.resolve()),
    delete: vi.fn(() => Promise.resolve()),
  };
  const settings = new PixabaySettingsService(
    client as unknown as PixabayClient,
    store as unknown as SettingsStore,
  );
  const provider = new PixabayProvider(client as unknown as PixabayClient, settings);
  return { provider, settings, client, store };
};

describe('importRendition', () => {
  it('takes the smallest video that stays sharp in a 1080 px frame', () => {
    expect(importRendition(videoHit)?.width).toBe(1920);
    expect(importRendition({ ...videoHit, videos: { tiny: file(640, 360) } })?.width).toBe(640);
  });
});

describe('PixabaySettingsService', () => {
  it('shows only the end of the key', async () => {
    const { settings } = setup();
    expect(await settings.get()).toEqual({
      configured: true,
      apiKeyHint: '1234',
      updatedAt: '2026-12-07T10:00:00.000Z',
    });
  });

  it('saves a key only after Pixabay accepts it', async () => {
    const { settings, client, store } = setup();
    client.verifyKey.mockRejectedValueOnce(new ValidationFailedError('bad key'));
    await expect(settings.update({ apiKey: 'wrong-key' })).rejects.toThrow('bad key');
    expect(store.set).not.toHaveBeenCalled();
    await settings.update({ apiKey: 'right-key' });
    expect(store.set).toHaveBeenCalledWith('pixabay', { apiKey: 'right-key' });
  });
});

describe('PixabayProvider', () => {
  it('needs a key to search', async () => {
    const { provider } = setup(null);
    await expect(
      provider.search({ type: 'photo', q: '', page: 1, orientation: 'all' }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('searches with filters and counts pages', async () => {
    const { provider, client } = setup();
    const result = await provider.search({ type: 'photo', q: 'цветы', page: 2, orientation: 'vertical' });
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
    expect(result).toMatchObject({ total: 120, page: 2, pageCount: 3 });
    expect(result.hits[0]).toMatchObject({ id: '8', width: 4000, author: 'someone' });
  });

  it('plays videos through the API', async () => {
    const { provider, client } = setup();
    client.search.mockResolvedValueOnce({ total: 1, totalHits: 1, hits: [videoHit] });
    const result = await provider.search({ type: 'video', q: 'sea', page: 1, orientation: 'all' });
    expect(result.hits[0]).toMatchObject({
      previewUrl: '/api/v1/stock/pixabay/videos/7/preview',
      width: 1920,
      durationSec: 12,
    });
  });

  it('names the import after the tags and keeps the photo type', async () => {
    const { provider } = setup();
    expect(await provider.importFile('photo', '8')).toMatchObject({
      extension: '.png',
      mime: 'image/png',
      baseName: 'pixabay-8-flower',
      author: 'someone',
    });
  });

  it('takes the lightest rendition for a preview', async () => {
    const { provider, client } = setup();
    client.search.mockResolvedValueOnce({ total: 1, totalHits: 1, hits: [videoHit] });
    expect((await provider.previewFile('7')).href).toBe('https://cdn.pixabay.com/640.mp4');
  });

  it('refuses ids Pixabay cannot have', async () => {
    const { provider, client } = setup();
    await expect(provider.importFile('video', '../x')).rejects.toBeInstanceOf(NotFoundError);
    expect(client.search).not.toHaveBeenCalled();
  });
});
