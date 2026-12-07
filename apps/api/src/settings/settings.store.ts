import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AppSettingEntity } from '@vgen/db';
import { Redis } from 'ioredis';
import type { Repository } from 'typeorm';
import type { z } from 'zod';
import { REDIS } from '../redis/redis.module.js';

/** A stored settings group and when it last changed. */
export interface StoredSetting<T> {
  readonly value: T;
  readonly updatedAt: Date;
}

interface CachedRow {
  readonly value: unknown;
  readonly updatedAt: string;
}

const cacheKey = (key: string): string => `settings:${key}`;

/**
 * App settings (`app_setting` rows, one per group, e.g. `pixabay`), read through a Redis cache:
 * every request that needs a key (each Pixabay search) is served from Redis, not Postgres.
 * Writes go to Postgres and drop the cached copy.
 */
@Injectable()
export class SettingsStore {
  constructor(
    @InjectRepository(AppSettingEntity) private readonly repository: Repository<AppSettingEntity>,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  /** The group's value, or null when none is stored (or it no longer fits `schema`). */
  async get<T>(key: string, schema: z.ZodType<T>): Promise<StoredSetting<T> | null> {
    const row = await this.row(key);
    if (!row) return null;
    const parsed = schema.safeParse(row.value);
    return parsed.success ? { value: parsed.data, updatedAt: new Date(row.updatedAt) } : null;
  }

  async set(key: string, value: Readonly<Record<string, unknown>>): Promise<void> {
    // `save` inserts or updates by the primary key.
    await this.repository.save(this.repository.create({ key, value: { ...value }, updatedAt: new Date() }));
    await this.redis.del(cacheKey(key));
  }

  async delete(key: string): Promise<void> {
    await this.repository.delete({ key });
    await this.redis.del(cacheKey(key));
  }

  /** From Redis; on a miss from Postgres, cached (a missing row too, as `null`). */
  private async row(key: string): Promise<CachedRow | null> {
    const cached = await this.redis.get(cacheKey(key));
    if (cached !== null) return JSON.parse(cached) as CachedRow | null;
    const entity = await this.repository.findOneBy({ key });
    const row = entity ? { value: entity.value, updatedAt: entity.updatedAt.toISOString() } : null;
    await this.redis.set(cacheKey(key), JSON.stringify(row));
    return row;
  }
}
