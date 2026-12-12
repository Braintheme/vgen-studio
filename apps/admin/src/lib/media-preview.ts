// Pure helpers of the media preview (no Vue): a library file as shown large, stepping.
import type { MediaAssetDto } from '@vgen/shared';
import { formatBytes, formatDuration, formatRelativeTime } from './format';
import type { MediaPreviewView } from './ui-types';

/** A library file as the preview shows it: the photo (its ~1600 px preview) or the video's proxy. */
export const toMediaPreview = (
  item: MediaAssetDto,
  selected: boolean,
  now: Date = new Date(),
): MediaPreviewView => {
  const video = item.kind === 'video';
  return {
    id: item.id,
    kind: video ? 'video' : 'image',
    name: item.originalName,
    imageUrl: video ? null : (item.previewUrl ?? item.url),
    originalUrl: item.url,
    videoUrl: video ? (item.video?.proxyUrl ?? item.url) : null,
    posterUrl: item.previewUrl,
    durationSec: item.durationSec ?? 0,
    filmstrip: item.video?.filmstrip ?? null,
    sizeLabel: formatBytes(item.size),
    dimensionsLabel:
      item.width !== null && item.height !== null ? `${String(item.width)} × ${String(item.height)}` : null,
    dateLabel: formatRelativeTime(item.createdAt, now),
    durationLabel: video && item.durationSec !== null ? formatDuration(item.durationSec) : null,
    selected,
  };
};

/** The file next to `current` in `order` (`delta` -1: previous), or null at an end. */
export const stepId = (order: readonly string[], current: string, delta: -1 | 1): string | null => {
  const index = order.indexOf(current);
  if (index < 0) return null;
  return order[index + delta] ?? null;
};
