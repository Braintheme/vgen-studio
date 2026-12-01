import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { makeThumbnail, THUMB_SHORT_SIDE } from './media-thumbnail.js';

const preview = (width: number, height: number): Promise<Buffer> =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .webp()
    .toBuffer();

describe('makeThumbnail', () => {
  it('shrinks the preview to the short side, keeping its shape', async () => {
    const meta = await sharp(await makeThumbnail(await preview(1200, 1600))).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(THUMB_SHORT_SIDE);
    expect(meta.height).toBe(533);
  });

  it('never enlarges a small preview', async () => {
    const meta = await sharp(await makeThumbnail(await preview(300, 200))).metadata();
    expect([meta.width, meta.height]).toEqual([300, 200]);
  });
});
