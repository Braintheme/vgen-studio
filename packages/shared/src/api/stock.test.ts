import { describe, expect, it } from 'vitest';
import { MediaSourceDtoSchema, StockImportRequestSchema, StockSearchQuerySchema } from './stock.js';

describe('stock contract', () => {
  it('fills search defaults', () => {
    expect(StockSearchQuerySchema.parse({ type: 'photo' })).toEqual({
      type: 'photo',
      q: '',
      page: 1,
      orientation: 'all',
    });
  });

  it('takes a video fragment of at least a second, in order', () => {
    const request = { type: 'video', id: '7', fragment: { startSec: 2, endSec: 5.5 } };
    expect(StockImportRequestSchema.parse(request).fragment).toEqual({ startSec: 2, endSec: 5.5 });
    expect(
      StockImportRequestSchema.safeParse({ ...request, fragment: { startSec: 2, endSec: 2.5 } }).success,
    ).toBe(false);
    expect(
      StockImportRequestSchema.safeParse({ ...request, fragment: { startSec: 5, endSec: 2 } }).success,
    ).toBe(false);
  });

  it('refuses a fragment of a photo', () => {
    expect(
      StockImportRequestSchema.safeParse({ type: 'photo', id: '8', fragment: { startSec: 0, endSec: 3 } })
        .success,
    ).toBe(false);
  });

  it('reads sources stored before fragments existed', () => {
    const old = { provider: 'pixabay', id: '7', author: 'a', pageUrl: 'https://pixabay.com/x' };
    expect(MediaSourceDtoSchema.parse(old)).toEqual(old);
  });
});
