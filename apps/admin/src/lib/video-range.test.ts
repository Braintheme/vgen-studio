import { describe, expect, it } from 'vitest';
import { clampVideoRange, initialVideoRange, isNearRange, shiftRange, startRange } from './video-range';

const limits = { durationSec: 40, minSec: 3, maxSec: 30 };

describe('clampVideoRange', () => {
  it('keeps a valid fragment and rounds to 0.1 s', () => {
    expect(clampVideoRange({ startSec: 2.04, endSec: 14.96 }, limits)).toEqual({ startSec: 2, endSec: 15 });
  });

  it('keeps the fragment inside the video', () => {
    expect(clampVideoRange({ startSec: 38, endSec: 45 }, limits)).toEqual({ startSec: 37, endSec: 40 });
    expect(clampVideoRange({ startSec: -2, endSec: 5 }, limits)).toEqual({ startSec: 0, endSec: 5 });
  });

  it('moves the other handle to respect the length limits', () => {
    const previous = { startSec: 5, endSec: 15 };
    // Start dragged far left: the end follows to stay within 30 s.
    expect(clampVideoRange({ startSec: 0, endSec: 40 }, limits)).toEqual({ startSec: 0, endSec: 30 });
    // End dragged past the maximum: the start follows.
    expect(clampVideoRange({ startSec: 5, endSec: 39 }, limits, previous)).toEqual({
      startSec: 9,
      endSec: 39,
    });
    // End dragged below the minimum: the start follows, down to 0.
    expect(clampVideoRange({ startSec: 5, endSec: 6 }, limits, previous)).toEqual({ startSec: 3, endSec: 6 });
    expect(clampVideoRange({ startSec: 5, endSec: 1 }, limits, previous)).toEqual({ startSec: 0, endSec: 3 });
    // Start dragged past the end: the end follows.
    expect(clampVideoRange({ startSec: 14, endSec: 15 }, limits, previous)).toEqual({
      startSec: 14,
      endSec: 17,
    });
  });

  it('uses a video shorter than the minimum whole', () => {
    expect(clampVideoRange({ startSec: 1, endSec: 2 }, { ...limits, durationSec: 2.5 })).toEqual({
      startSec: 0,
      endSec: 2.5,
    });
  });
});

describe('initialVideoRange', () => {
  it('starts at 0 with the preferred length when it fits', () => {
    expect(initialVideoRange(limits, 12)).toEqual({ startSec: 0, endSec: 12 });
    expect(initialVideoRange({ ...limits, durationSec: 8 }, 12)).toEqual({ startSec: 0, endSec: 8 });
  });
});

describe('shiftRange', () => {
  it('moves the range as a whole, keeping its length', () => {
    expect(shiftRange([10, 20], 5.04, 60)).toEqual([15, 25]);
    expect(shiftRange([10, 20], -3, 60)).toEqual([7, 17]);
  });

  it('stops at the ends of the video', () => {
    expect(shiftRange([10, 20], -15, 60)).toEqual([0, 10]);
    expect(shiftRange([10, 20], 100, 60)).toEqual([50, 60]);
  });

  it('keeps the start on the step grid at the end of a video of any length', () => {
    expect(shiftRange([0, 5], 100, 12.37)).toEqual([7.3, 12.3]);
  });

  it('keeps a range as long as the video where it is', () => {
    expect(shiftRange([0, 30], 4, 30)).toEqual([0, 30]);
  });
});

describe('startRange', () => {
  const limits = { durationSec: 60, minSec: 2, maxSec: 10 };
  it('takes a fragment picked in the media dialog, within the limits', () => {
    const pending = { startSec: 5, endSec: 35 };
    expect(startRange({ limits, preferredSec: 6, current: null, replaced: true, pending })).toEqual({
      startSec: 5,
      endSec: 15,
    });
  });

  it('starts a replaced video from the top, keeps a stored range otherwise', () => {
    const current = { startSec: 20, endSec: 26 };
    expect(startRange({ limits, preferredSec: 6, current, replaced: true, pending: null })).toEqual({
      startSec: 0,
      endSec: 6,
    });
    expect(startRange({ limits, preferredSec: 6, current, replaced: false, pending: null })).toEqual(current);
    expect(startRange({ limits, preferredSec: 6, current: null, replaced: false, pending: null })).toEqual({
      startSec: 0,
      endSec: 6,
    });
  });
});

describe('isNearRange', () => {
  it('treats a part clamped to the proxy length as the same part', () => {
    expect(isNearRange({ startSec: 2, endSec: 12.4 }, { startSec: 2, endSec: 12.3 })).toBe(true);
    expect(isNearRange({ startSec: 2, endSec: 12.4 }, { startSec: 2.5, endSec: 12.4 })).toBe(false);
  });
});
