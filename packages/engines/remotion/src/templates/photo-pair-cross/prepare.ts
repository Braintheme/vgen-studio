// Asset hook and media checks of the cross collage (isomorphic: pixel work goes through the toolkit).
import {
  FORMATS,
  type Format,
  type MediaInfo,
  type MediaInfoMap,
  type MediaWarning,
  type PreparedImage,
  type PreparedMediaMap,
  type PrepareAssetsContext,
  type SharpenLevel,
  type Size,
} from '@vgen/shared';
import { placePhoto, unitOf } from '../../core/slides/geometry.js';
import { crossLayout, type CrossLayout, type CrossParams } from './layout.js';

/** The props the geometry depends on. */
export interface CrossGeometryProps {
  readonly format: Format;
  readonly params: CrossParams;
}

/**
 * A slide's layout in output (CSS) pixels: the same math in the composition and here. Sizes in
 * the params are design pixels (1080 on the short side) and the card size is a percentage.
 */
export const slideLayout = (
  frame: Size,
  photos: readonly [Size, Size],
  params: CrossGeometryProps['params'],
): CrossLayout => {
  const unit = unitOf(frame);
  return crossLayout(frame, photos, {
    ...params,
    gap: Math.round(params.gap * unit),
    cardGap: Math.round(params.cardGap * unit),
    cardSize: params.cardSize / 100,
  });
};

/** Where a photo covering the whole frame is drawn (frame coordinates). */
export const backgroundRect = (photo: Size, frame: Size) => placePhoto(photo, frame, 'fill', 'center');

/** Key of the card-sized copies the hook adds next to `photos` (same order). */
export const CARDS_KEY = 'cards';

/**
 * Brings every photo to the exact pixel sizes it is drawn at (times the output scale): a copy
 * covering the frame for the background and a card-sized copy, so the renderer draws both 1:1
 * and the sharpening happens once, after the last resize.
 */
export const preparePhotoPairCross = async (
  context: PrepareAssetsContext<
    CrossGeometryProps & { readonly imageProcessing: { readonly sharpen: SharpenLevel } }
  >,
): Promise<PreparedMediaMap> => {
  const photos = context.media['photos'];
  if (!Array.isArray(photos)) return context.media;
  const list = photos as readonly PreparedImage[];
  const { props } = context;
  const frame = FORMATS[props.format];
  const scale = context.frame.width / frame.width;
  const sharpen = props.imageProcessing.sharpen;
  const scaled = (size: Size): Size => ({
    width: Math.round(size.width * scale),
    height: Math.round(size.height * scale),
  });

  const backgrounds: PreparedImage[] = [];
  const cards: PreparedImage[] = [];
  for (let index = 0; index + 1 < list.length; index += 2) {
    const pair = [list[index], list[index + 1]] as [PreparedImage, PreparedImage];
    // Background copies first: the composition lays the slide out from their sizes, so the
    // cards are computed from the same numbers here.
    const covers = [] as PreparedImage[];
    for (const photo of pair) {
      covers.push(
        await context.images.resize(photo, scaled(backgroundRect(photo, frame)), { fit: 'cover', sharpen }),
      );
    }
    const drawn = covers.map((cover) => ({ width: cover.width / scale, height: cover.height / scale }));
    const layout = slideLayout(frame, drawn as [Size, Size], props.params);
    const cardCopies = [...covers];
    for (const card of layout.cards) {
      cardCopies[card.photo] = await context.images.resize(pair[card.photo], scaled(card.rect), {
        fit: 'cover',
        sharpen,
      });
    }
    backgrounds.push(...covers);
    cards.push(...cardCopies);
  }
  return { ...context.media, photos: backgrounds, [CARDS_KEY]: cards };
};

const slideList = (slides: readonly number[]): string =>
  `${slides.length === 1 ? 'Slide' : 'Slides'} ${slides.join(', ')}`;

/** Non-blocking checks: an unpaired photo, photos too small for 1080 px. */
export const checkPhotoPairCrossMedia = (media: MediaInfoMap): readonly MediaWarning[] => {
  const value = media['photos'];
  const photos = Array.isArray(value) ? (value as readonly MediaInfo[]) : [];
  const warnings: MediaWarning[] = [];
  if (photos.length % 2 === 1) {
    warnings.push({
      code: 'UNPAIRED_PHOTO',
      severity: 'warning',
      slots: ['photos'],
      message: `Photo ${String(photos.length)} has no pair: add a second photo or remove it.`,
    });
  }
  const small: number[] = [];
  for (let index = 0; index + 1 < photos.length; index += 2) {
    const pair = [photos[index], photos[index + 1]] as [MediaInfo, MediaInfo];
    if (pair.some((photo) => photo.width && photo.height && Math.min(photo.width, photo.height) < 1080)) {
      small.push(index / 2 + 1);
    }
  }
  if (small.length > 0) {
    warnings.push({
      code: 'LOW_RESOLUTION',
      severity: 'info',
      slots: ['photos'],
      message: `${slideList(small)}: photos smaller than 1080 px on the short side will look soft as backgrounds.`,
    });
  }
  return warnings;
};
