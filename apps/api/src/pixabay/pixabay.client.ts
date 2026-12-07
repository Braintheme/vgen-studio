import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { PixabayMediaType } from '@vgen/shared';
import { Redis } from 'ioredis';
import { z } from 'zod';
import { RateLimitedError, UpstreamFailedError, ValidationFailedError } from '../common/errors.js';
import { REDIS } from '../redis/redis.module.js';

const ENDPOINTS: Readonly<Record<PixabayMediaType, string>> = {
  photo: 'https://pixabay.com/api/',
  video: 'https://pixabay.com/api/videos/',
};

/** Pixabay asks clients to cache responses for 24 hours. */
const CACHE_TTL_SEC = 24 * 60 * 60;
/** Pixabay's limit: 100 requests per 60 seconds per key. */
export const PIXABAY_RATE_LIMIT = 100;
const RATE_WINDOW_SEC = 60;
const REQUEST_TIMEOUT_MS = 15_000;

const VideoFileSchema = z.object({
  url: z.string(),
  width: z.number(),
  height: z.number(),
  size: z.number().default(0),
  thumbnail: z.string().optional(),
});
export type PixabayVideoFile = z.infer<typeof VideoFileSchema>;

const HitSchema = z.object({
  id: z.number().int(),
  pageURL: z.string(),
  tags: z.string().default(''),
  user: z.string().default(''),
  duration: z.number().optional(),
  videos: z.partialRecord(z.enum(['large', 'medium', 'small', 'tiny']), VideoFileSchema).optional(),
  webformatURL: z.string().optional(),
  largeImageURL: z.string().optional(),
  imageWidth: z.number().optional(),
  imageHeight: z.number().optional(),
});
export type PixabayRawHit = z.infer<typeof HitSchema>;

const ResponseSchema = z.object({
  total: z.number().default(0),
  totalHits: z.number().default(0),
  hits: z.array(HitSchema),
});
export type PixabayResponse = z.infer<typeof ResponseSchema>;

/** Files are fetched from Pixabay's own hosts only. */
export const isPixabayFileUrl = (url: URL): boolean =>
  url.protocol === 'https:' && (url.hostname === 'pixabay.com' || url.hostname.endsWith('.pixabay.com'));

/** The cache key leaves the API key out: results are the same for every key. */
const cacheKeyOf = (type: PixabayMediaType, params: Readonly<Record<string, string>>): string => {
  const query = new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)));
  return `pixabay:cache:${type}:${createHash('sha1').update(query.toString()).digest('hex')}`;
};

/**
 * Pixabay's search API. Responses are cached in Redis for 24 hours and requests are counted
 * in Redis per minute, so the app never goes past Pixabay's limit (a 429 there blocks the key).
 */
@Injectable()
export class PixabayClient {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async search(apiKey: string, type: PixabayMediaType, params: Readonly<Record<string, string>>) {
    const cacheKey = cacheKeyOf(type, params);
    const cached = await this.redis.get(cacheKey);
    if (cached !== null) {
      const parsed = ResponseSchema.safeParse(JSON.parse(cached));
      if (parsed.success) return parsed.data;
    }
    const body = await this.request(apiKey, type, params);
    await this.redis.set(cacheKey, JSON.stringify(body), 'EX', CACHE_TTL_SEC);
    return body;
  }

  /** Whether Pixabay accepts the key (one uncached request). */
  async verifyKey(apiKey: string): Promise<void> {
    await this.request(apiKey, 'photo', { q: 'nature', per_page: '3' });
  }

  private async request(
    apiKey: string,
    type: PixabayMediaType,
    params: Readonly<Record<string, string>>,
  ): Promise<PixabayResponse> {
    await this.countRequest();
    const url = new URL(ENDPOINTS[type]);
    url.searchParams.set('key', apiKey);
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch {
      throw new UpstreamFailedError('Pixabay did not answer: check the connection and try again');
    }
    if (response.status === 429) {
      throw new RateLimitedError('Pixabay asks to slow down: try again in a minute');
    }
    if (response.status === 400 && /key/i.test(await response.text())) {
      throw new ValidationFailedError('Pixabay does not accept the API key', [
        { path: 'apiKey', message: 'Invalid API key: copy it again from pixabay.com/api/docs' },
      ]);
    }
    if (!response.ok)
      throw new UpstreamFailedError(`Pixabay answered with an error (${String(response.status)})`);
    const parsed = ResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new UpstreamFailedError('Pixabay answered something unexpected');
    return parsed.data;
  }

  /** One request in this minute's window; past the limit the request is not sent. */
  private async countRequest(): Promise<void> {
    const window = Math.floor(Date.now() / (RATE_WINDOW_SEC * 1000));
    const key = `pixabay:rate:${String(window)}`;
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, RATE_WINDOW_SEC * 2);
    if (count > PIXABAY_RATE_LIMIT) {
      const waitSec = RATE_WINDOW_SEC - (Math.floor(Date.now() / 1000) % RATE_WINDOW_SEC);
      throw new RateLimitedError(
        `Pixabay allows ${String(PIXABAY_RATE_LIMIT)} requests a minute: try again in ${String(waitSec)} s`,
      );
    }
  }
}
