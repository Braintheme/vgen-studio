import { describe, expect, it } from 'vitest';
import {
  slotAccepts,
  slotFileKinds,
  slotItemLengthPath,
  slotRangePath,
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
