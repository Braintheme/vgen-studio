import type { MediaLibraryItemDto } from '@vgen/shared';
import { describe, expect, it } from 'vitest';
import { stepId, toMediaPreview } from './media-preview';

const item = (overrides: Partial<MediaLibraryItemDto> = {}): MediaLibraryItemDto => ({
  id: 'a',
  kind: 'image',
  role: 'upload',
  originalName: 'a.jpg',
  mime: 'image/jpeg',
  size: 2048,
  width: 4000,
  height: 3000,
  durationSec: null,
  createdAt: '2026-10-10T10:00:00.000Z',
  capturedAt: null,
  capturedOn: null,
  url: '/api/v1/media/a/file',
  previewUrl: '/api/v1/media/a/file?variant=preview',
  thumbUrl: null,
  peaksUrl: null,
  video: null,
  source: null,
  renderCount: 0,
  projectCount: 0,
  groupCount: 0,
  ...overrides,
});

const filmstrip = { url: '/strip', frames: 10, frameWidth: 160, frameHeight: 90, intervalSec: 1 };

describe('toMediaPreview', () => {
  it('shows a photo by its preview, or the original without one', () => {
    const photo = toMediaPreview(item(), true);
    expect(photo).toMatchObject({
      id: 'a',
      kind: 'image',
      imageUrl: '/api/v1/media/a/file?variant=preview',
      originalUrl: '/api/v1/media/a/file',
      videoUrl: null,
      dimensionsLabel: '4000 × 3000',
      selected: true,
    });
    expect(toMediaPreview(item({ previewUrl: null }), false).imageUrl).toBe('/api/v1/media/a/file');
  });

  it('plays a video from its proxy, or the original without one', () => {
    const video = item({
      kind: 'video',
      durationSec: 65,
      video: { fps: 30, hasAudio: true, proxyUrl: '/proxy', filmstrip },
    });
    expect(toMediaPreview(video, false)).toMatchObject({
      kind: 'video',
      imageUrl: null,
      videoUrl: '/proxy',
      posterUrl: '/api/v1/media/a/file?variant=preview',
      durationSec: 65,
      durationLabel: '1:05 min',
      filmstrip,
    });
    const bare = item({ kind: 'video', durationSec: null, video: null });
    expect(toMediaPreview(bare, false)).toMatchObject({ videoUrl: '/api/v1/media/a/file', durationSec: 0 });
  });
});

describe('stepId', () => {
  const order = ['a', 'b', 'c'];
  it('moves to the neighbour, stops at the ends', () => {
    expect(stepId(order, 'b', 1)).toBe('c');
    expect(stepId(order, 'b', -1)).toBe('a');
    expect(stepId(order, 'c', 1)).toBeNull();
    expect(stepId(order, 'a', -1)).toBeNull();
    expect(stepId(order, 'x', 1)).toBeNull();
  });
});
