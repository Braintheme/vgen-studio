import { describe, expect, it } from 'vitest';
import { cardItemAt, reelTimeline, screenIndexAt, type ReelTimelineInput } from './timeline.js';

/** The reference cut (references/2) at 60 fps: 12.5 s clip, 8 screens, the card. */
const reference: ReelTimelineInput = {
  fps: 60,
  clipSec: 12.48,
  screens: 8,
  screenSec: 0.83,
  beforeHoldSec: 0.97,
  revealSec: 0.7,
  afterHoldSec: 0.8,
  punchInAtSec: 10.2,
  shutterBeforeSec: 0.6,
};

describe('reelTimeline', () => {
  it('lays the sections out back to back and derives the length', () => {
    const t = reelTimeline(reference);
    expect(t.clip).toEqual({ from: 0, to: 749 });
    expect(t.settings).toEqual({ from: 749, to: 749 + 8 * 50 });
    expect(t.card.from).toBe(t.settings.to);
    expect(t.totalFrames).toBe(t.card.to);
    // Within two frames of the reference cuts (748, 1148) and wipe start (1206).
    expect(Math.abs(t.settings.from - 748)).toBeLessThanOrEqual(2);
    expect(Math.abs(t.card.from - 1148)).toBeLessThanOrEqual(2);
    expect(Math.abs(t.reveal.from - 1206)).toBeLessThanOrEqual(2);
    expect(Math.abs(t.totalFrames / 60 - 21.6)).toBeLessThan(0.1);
  });

  it('punches in where asked and takes the title out with it', () => {
    const t = reelTimeline(reference);
    expect(t.punchIn).toEqual({ from: 612, duration: 12 });
    expect(t.titleExit).toBe(612);
  });

  it('drops a punch-in that would not fit in the clip', () => {
    const late = reelTimeline({ ...reference, punchInAtSec: 12.3 });
    expect(late.punchIn).toBeNull();
    expect(late.titleExit).toBeNull();
    expect(reelTimeline({ ...reference, punchInAtSec: null }).punchIn).toBeNull();
  });

  it('switches screenshots hard and clamps outside the section', () => {
    const t = reelTimeline({ ...reference, fps: 30, screenSec: 1 });
    expect(screenIndexAt(-5, t)).toBe(0);
    expect(screenIndexAt(29, t)).toBe(0);
    expect(screenIndexAt(30, t)).toBe(1);
    expect(screenIndexAt(10_000, t)).toBe(7);
  });

  it('keeps one placeholder screen when none are uploaded', () => {
    const t = reelTimeline({ ...reference, screens: 0 });
    expect(t.settings.to - t.settings.from).toBe(t.screenFrames);
  });

  it('drops the settings section on request: the card follows the clip, the rest keeps its timing', () => {
    const full = reelTimeline(reference);
    const short = reelTimeline({ ...reference, showSettings: false });
    expect(short.settings).toEqual({ from: full.clip.to, to: full.clip.to });
    expect(short.card.from).toBe(full.clip.to);
    expect(short.totalFrames).toBe(full.totalFrames - (full.settings.to - full.settings.from));
    expect(short.shutterAt).toBe(full.shutterAt);
    expect(short.reveal.from - short.card.from).toBe(full.reveal.from - full.card.from);
    expect(reelTimeline({ ...reference, showSettings: true })).toEqual(full);
  });

  it('clicks the shutter before the zoom and starts the swoosh with the wipe in the card', () => {
    const t = reelTimeline(reference);
    // The zoom starts half a seam (15 frames) before the cut at 749; the click 0.6 s earlier.
    expect(t.shutterAt).toBe(749 - 15 - 36);
    expect(reelTimeline({ ...reference, shutterBeforeSec: 1 }).shutterAt).toBe(749 - 15 - 60);
    expect(t.swooshAt).toBe(t.reveal.from - 2);
    expect(t.swooshAt).toBeGreaterThanOrEqual(t.card.from);
  });
});

describe('reelTimeline with the palette finale', () => {
  it('gives the last section the finale length, the rest unchanged', () => {
    const card = reelTimeline(reference);
    const palette = reelTimeline({ ...reference, finaleSec: 7 });
    expect(palette.clip).toEqual(card.clip);
    expect(palette.settings).toEqual(card.settings);
    expect(palette.card).toEqual({ from: card.card.from, to: card.card.from + 420 });
    expect(palette.totalFrames).toBe(card.card.from + 420);
    expect(reelTimeline({ ...reference, finaleSec: null })).toEqual(card);
  });
});

describe('card items', () => {
  it('shows one pair by default, as before', () => {
    const t = reelTimeline(reference);
    expect(t.items).toEqual([{ from: t.card.from, to: t.card.to, reveal: t.reveal.from }]);
    expect(t.swooshAts).toEqual([t.swooshAt]);
  });

  it('plays several pairs back to back, each with its reveal and swoosh', () => {
    const t = reelTimeline({ ...reference, photoSet: 'pairs', items: 3 });
    const pair = 58 + 42 + 48;
    expect(t.card.to - t.card.from).toBe(3 * pair);
    expect(t.items.map((item) => item.from - t.card.from)).toEqual([0, pair, 2 * pair]);
    expect(t.items.map((item) => (item.reveal ?? 0) - item.from)).toEqual([58, 58, 58]);
    expect(t.swooshAts).toHaveLength(3);
    expect(cardItemAt(t.card.from + pair + 1, t)).toBe(1);
    expect(cardItemAt(t.totalFrames + 10, t)).toBe(2);
  });

  it('shows photos for their time each, without reveals', () => {
    const t = reelTimeline({ ...reference, photoSet: 'photos', items: 7, photoSec: 1 });
    expect(t.card.to - t.card.from).toBe(7 * 60);
    expect(t.items.every((item) => item.reveal === null)).toBe(true);
    expect(t.swooshAts).toEqual([]);
    expect(t.photoFadeFrames).toBe(21);
  });

  it('cuts between photos, and between before and after, when asked', () => {
    const photos = reelTimeline({
      ...reference,
      fps: 30,
      photoSet: 'photos',
      items: 4,
      photoSec: 0.1,
      photoFadeSec: 0,
    });
    expect(photos.card.to - photos.card.from).toBe(4 * 3);
    expect(photos.photoFadeFrames).toBe(0);
    const pair = reelTimeline({
      ...reference,
      fps: 30,
      beforeHoldSec: 0.1,
      revealSec: 0,
      afterHoldSec: 0.1,
    });
    expect(pair.card.to - pair.card.from).toBe(6);
    expect(pair.reveal).toEqual({ from: pair.card.from + 3, duration: 0 });
  });

  it('has no items with the palette finale', () => {
    expect(reelTimeline({ ...reference, finaleSec: 5 }).items).toEqual([]);
  });
});
