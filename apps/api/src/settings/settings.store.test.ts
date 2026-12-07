import type { AppSettingEntity } from '@vgen/db';
import type { Redis } from 'ioredis';
import type { Repository } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { SettingsStore } from './settings.store.js';

const Schema = z.object({ apiKey: z.string() });

const setup = (row: AppSettingEntity | null) => {
  const cache = new Map<string, string>();
  const redis = {
    get: vi.fn((key: string) => Promise.resolve(cache.get(key) ?? null)),
    set: vi.fn((key: string, value: string) => {
      cache.set(key, value);
      return Promise.resolve('OK');
    }),
    del: vi.fn((key: string) => Promise.resolve(Number(cache.delete(key)))),
  };
  const repository = {
    findOneBy: vi.fn(() => Promise.resolve(row)),
    create: vi.fn((value: Partial<AppSettingEntity>) => value),
    save: vi.fn((value: Partial<AppSettingEntity>) => Promise.resolve(value)),
    delete: vi.fn(() => Promise.resolve({ affected: 1 })),
  };
  const store = new SettingsStore(
    repository as unknown as Repository<AppSettingEntity>,
    redis as unknown as Redis,
  );
  return { store, repository, redis, cache };
};

const stored = {
  key: 'pixabay',
  value: { apiKey: 'secret-1234' },
  updatedAt: new Date('2026-12-07T10:00:00.000Z'),
} as AppSettingEntity;

describe('SettingsStore', () => {
  it('reads Postgres once, then Redis', async () => {
    const { store, repository } = setup(stored);
    expect(await store.get('pixabay', Schema)).toEqual({
      value: { apiKey: 'secret-1234' },
      updatedAt: stored.updatedAt,
    });
    await store.get('pixabay', Schema);
    expect(repository.findOneBy).toHaveBeenCalledTimes(1);
  });

  it('caches a missing group too', async () => {
    const { store, repository } = setup(null);
    expect(await store.get('pixabay', Schema)).toBeNull();
    expect(await store.get('pixabay', Schema)).toBeNull();
    expect(repository.findOneBy).toHaveBeenCalledTimes(1);
  });

  it('ignores a value that no longer fits its schema', async () => {
    const { store } = setup({ key: 'pixabay', value: { other: 1 }, updatedAt: stored.updatedAt });
    expect(await store.get('pixabay', Schema)).toBeNull();
  });

  it('drops the cached copy on writes', async () => {
    const { store, cache } = setup(stored);
    await store.get('pixabay', Schema);
    expect(cache.has('settings:pixabay')).toBe(true);
    await store.set('pixabay', { apiKey: 'new' });
    expect(cache.has('settings:pixabay')).toBe(false);
    await store.get('pixabay', Schema);
    await store.delete('pixabay');
    expect(cache.has('settings:pixabay')).toBe(false);
  });
});
