import { describe, expect, it } from 'vitest';
import {
  clampFragment,
  fragmentLabel,
  initialFragment,
  isStockProvider,
  scrubTime,
  stockKeyOf,
} from './stock';

describe('stock helpers', () => {
  it('keys a photo and a video with one id apart', () => {
    expect(stockKeyOf({ provider: 'pixabay', type: 'photo', id: '7' })).not.toBe(
      stockKeyOf({ provider: 'pixabay', type: 'video', id: '7' }),
    );
    expect(isStockProvider('pixabay')).toBe(true);
    expect(isStockProvider('library')).toBe(false);
  });

  it('starts with the first five seconds', () => {
    expect(initialFragment(30)).toEqual([0, 5]);
    expect(initialFragment(3)).toEqual([0, 3]);
    expect(initialFragment(0.5)).toEqual([0, 0.5]);
  });

  it('keeps a fragment at least a second long, moving the other handle', () => {
    // The start moved up to the end: the end gives way.
    expect(clampFragment([4.6, 5], [2, 5], 30)).toEqual([4.6, 5.6]);
    // The end moved down to the start: the start gives way.
    expect(clampFragment([2, 2.4], [2, 5], 30)).toEqual([1.4, 2.4]);
    // At the end of the video the moved handle gives way too.
    expect(clampFragment([29.8, 30], [10, 30], 30)).toEqual([29, 30]);
    expect(clampFragment([3, 9], [2, 5], 30)).toEqual([3, 9]);
  });

  it('labels a fragment and scrubs within the video', () => {
    expect(fragmentLabel([3, 8.5])).toBe('0:03.0–0:08.5 · 5.5 s');
    expect(scrubTime(0.25, 12)).toBe(3);
    expect(scrubTime(1.4, 12)).toBe(12);
  });
});
