// Shared by before/after templates (moved from templates/before-after; behaviour unchanged).
import type { PreparedImage, PreparedMedia, PrepareAssetsContext, PreparedMediaMap } from '@vgen/shared';

const single = (value: PreparedMedia | undefined): PreparedImage | null =>
  value && !Array.isArray(value) ? (value as PreparedImage) : null;

/**
 * Before and after must share the exact framing: the after photo is brought to
 * the before photo's pixel size (cover-cropped if proportions differ).
 */
export const alignBeforeAfter = async (context: PrepareAssetsContext<unknown>): Promise<PreparedMediaMap> => {
  const before = single(context.media['before']);
  const after = single(context.media['after']);
  if (!before || !after || (before.width === after.width && before.height === after.height)) {
    return context.media;
  }

  const beforeRatio = before.width / before.height;
  const afterRatio = after.width / after.height;
  if (Math.abs(beforeRatio - afterRatio) / beforeRatio > 0.01) {
    context.warn({
      code: 'ASPECT_MISMATCH',
      severity: 'warning',
      slots: ['before', 'after'],
      message: 'Before and after have different proportions; the after photo was cropped to match.',
    });
  }

  const aligned = await context.images.resize(
    after,
    { width: before.width, height: before.height },
    { fit: 'cover' },
  );
  return { ...context.media, after: aligned };
};

/**
 * Before/after pairs in one list (`before, after, before, after…`): each after photo is brought
 * to its before photo's pixel size, like `alignBeforeAfter`. `enabled` false (the list is read
 * photo by photo) returns the media unchanged.
 */
export const alignPairsInList = async (
  context: PrepareAssetsContext<unknown>,
  key: string,
  enabled: boolean,
): Promise<PreparedMediaMap> => {
  const value = context.media[key];
  if (!enabled || !Array.isArray(value)) return context.media;
  const items = [...(value as readonly PreparedImage[])];
  let mismatched = false;
  for (let index = 0; index + 1 < items.length; index += 2) {
    const before = items[index];
    const after = items[index + 1];
    if (!before || !after || (before.width === after.width && before.height === after.height)) continue;
    const ratio = before.width / before.height;
    if (Math.abs(after.width / after.height - ratio) / ratio > 0.01) mismatched = true;
    items[index + 1] = await context.images.resize(
      after,
      { width: before.width, height: before.height },
      { fit: 'cover' },
    );
  }
  if (mismatched) {
    context.warn({
      code: 'ASPECT_MISMATCH',
      severity: 'warning',
      slots: [key],
      message: 'Some pairs have photos of different proportions; their after photos were cropped to match.',
    });
  }
  return { ...context.media, [key]: items };
};
