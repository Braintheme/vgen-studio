import { describe, expect, it } from 'vitest';
import {
  slotAccepts,
  slotFileKinds,
  slotItemLengthPath,
  slotRangePath,
  withItemLengths,
  type MediaSlot,
} from './media-slots.js';

const slot = (extra: Partial<MediaSlot>): MediaSlot => ({
  key: 'scenes',
  kind: 'visual',
  label: 'Scenes',
  required: true,
  ...extra,
});

describe('slot kinds', () => {
  it('takes photos and videos in a visual slot', () => {
    expect(slotAccepts('visual', 'image')).toBe(true);
    expect(slotAccepts('visual', 'video')).toBe(true);
    expect(slotAccepts('visual', 'audio')).toBe(false);
    expect(slotAccepts('image', 'video')).toBe(false);
    expect(slotFileKinds('visual')).toEqual(['image', 'video']);
    expect(slotFileKinds('video')).toEqual(['video']);
  });
});

describe('slotRangePath', () => {
  it("points at an item's own range", () => {
    const scenes = slot({ multiple: { min: 1, max: 10 }, items: { field: 'params.scenes', range: 'clip' } });
    expect(slotRangePath(scenes, 3)).toBe('params.scenes.3.clip');
  });

  it("falls back to the slot's range", () => {
    expect(slotRangePath(slot({ kind: 'video', range: 'params.clip' }), 0)).toBe('params.clip');
    expect(slotRangePath(slot({ items: { field: 'params.scenes' } }), 1)).toBeUndefined();
  });
});

describe('slotItemLengthPath', () => {
  it("points at an item's length mirror", () => {
    const items = { field: 'params.scenes', range: 'clip', length: 'durationSec' };
    expect(slotItemLengthPath(slot({ items }), 2)).toBe('params.scenes.2.durationSec');
    expect(slotItemLengthPath(slot({ items: { field: 'params.scenes' } }), 2)).toBeUndefined();
  });
});

describe('withItemLengths', () => {
  const scenes = slot({ items: { field: 'params.scenes', range: 'clip', length: 'durationSec' } });
  const videos: Readonly<Record<string, number>> = { v1: 10, v2: 4 };
  const videoSecOf = (id: string): number | null => videos[id] ?? null;

  it("sets each video item's length from its fragment, clamped to the video", () => {
    const props = {
      media: { scenes: ['p1', 'v1', 'v2'] },
      params: {
        scenes: [
          { durationSec: 3, clip: { startSec: 0, endSec: 3.5 } },
          { durationSec: 3.5, clip: { startSec: 2, endSec: 6 } },
          { durationSec: 3.5, clip: { startSec: 1, endSec: 9 } },
        ],
      },
    };
    const result = withItemLengths([scenes], props, videoSecOf);
    expect(result.params.scenes.map((scene) => scene.durationSec)).toEqual([3, 4, 3]);
    // The input is not changed.
    expect(props.params.scenes[1]?.durationSec).toBe(3.5);
  });

  it('returns the same props when the lengths already match or there is nothing to mirror', () => {
    const props = {
      media: { scenes: ['v1', 'v2'] },
      params: { scenes: [{ durationSec: 4, clip: { startSec: 2, endSec: 6 } }] },
    };
    expect(withItemLengths([scenes], props, videoSecOf)).toBe(props);
    expect(withItemLengths([slot({})], props, videoSecOf)).toBe(props);
  });
});
