import sharp from 'sharp';

/** Short side of a thumbnail: a ~200 px grid tile on a 2x screen, cropped to a square. */
export const THUMB_SHORT_SIDE = 400;
const THUMB_QUALITY = 72;

/**
 * The small preview of grids and slot cards, made from the (already rotated, sRGB) preview:
 * ~20-40 KB instead of the preview's ~150 KB.
 */
export const makeThumbnail = (preview: Buffer): Promise<Buffer> =>
  sharp(preview)
    .resize(THUMB_SHORT_SIDE, THUMB_SHORT_SIDE, { fit: 'outside', withoutEnlargement: true })
    .webp({ quality: THUMB_QUALITY })
    .toBuffer();
