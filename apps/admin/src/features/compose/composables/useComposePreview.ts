import {
  slotRangePath,
  valueAtPath,
  type BaseProps,
  type MediaAssetDto,
  type MusicTrackDto,
  type PlayerInput,
  type ResolvedAudio,
  type ResolvedImage,
  type ResolvedMedia,
  type ResolvedMediaItem,
  type ResolvedVideo,
  type TemplateDefinition,
} from '@vgen/shared';
import { computed, type ComputedRef, type Ref } from 'vue';
import { useMediaAssets } from '@/queries/media';
import type { DraftMedia } from '@/stores/compose-draft';
import type { OutputSummary } from '@/features/compose/types';
import type { TemplateSettings } from './useComposeForm';

export interface ComposePreviewState {
  readonly input: ComputedRef<PlayerInput>;
  readonly summary: ComputedRef<OutputSummary>;
}

const toResolvedImage = (asset: MediaAssetDto): ResolvedImage => ({
  kind: 'image',
  // The ~1600 px preview keeps the browser fast; framing is identical to the original.
  src: asset.previewUrl ?? asset.url,
  width: asset.width ?? 0,
  height: asset.height ?? 0,
});

/** The whole video (light proxy), played from the chosen fragment's start (`rangePath`). */
const toResolvedVideo = (
  asset: MediaAssetDto,
  rangePath: string | undefined,
  settings: TemplateSettings,
): ResolvedVideo => {
  const range = (rangePath === undefined ? null : valueAtPath(settings, rangePath)) as {
    startSec?: unknown;
  } | null;
  return {
    kind: 'video',
    src: asset.video?.proxyUrl ?? asset.url,
    width: asset.width ?? 0,
    height: asset.height ?? 0,
    durationSec: asset.durationSec ?? 0,
    startSec: typeof range?.startSec === 'number' ? range.startSec : 0,
    hasAudio: asset.video?.hasAudio ?? false,
  };
};

export interface ComposePreviewDeps {
  readonly template: TemplateDefinition;
  /** Last valid settings (see useValidSettings). */
  readonly settings: Readonly<Ref<TemplateSettings>>;
  readonly media: ComputedRef<DraftMedia>;
  readonly assets: ComputedRef<ReadonlyMap<string, MediaAssetDto>>;
  readonly music: ComputedRef<ResolvedAudio | null>;
  /** Library tracks, for the template's sound cues. */
  readonly tracks: ComputedRef<readonly MusicTrackDto[]>;
}

/** Player input for the live preview: settings, resolved photos and the music track. */
export const useComposePreview = ({
  template,
  settings,
  media,
  assets,
  music,
  tracks,
}: ComposePreviewDeps): ComposePreviewState => {
  // Library images chosen in settings (a title's PNG): the original file keeps transparency.
  const imageIds = computed(() => template.imageAssets?.({ ...settings.value, media: media.value }) ?? {});
  const { assets: imageAssets } = useMediaAssets(() => Object.values(imageIds.value));
  const input = computed<PlayerInput>(() => {
    const props: BaseProps = { ...settings.value, media: media.value };
    const resolvedMedia: Record<string, ResolvedMedia[string]> = {};
    for (const slot of template.mediaSlots) {
      const resolve = (id: string, index: number): ResolvedMediaItem | null => {
        const asset = assets.value.get(id);
        if (!asset) return null;
        return asset.kind === 'video'
          ? toResolvedVideo(asset, slotRangePath(slot, index), settings.value)
          : toResolvedImage(asset);
      };
      const value = media.value[slot.key];
      if (slot.multiple) {
        const ids = typeof value === 'string' ? [value] : [...(value ?? [])];
        resolvedMedia[slot.key] = ids.map(resolve).filter((item): item is ResolvedMediaItem => item !== null);
      } else {
        resolvedMedia[slot.key] = typeof value === 'string' ? resolve(value, 0) : null;
      }
    }
    const sounds: Record<string, ResolvedAudio> = {};
    for (const [cue, trackId] of Object.entries(template.soundTracks?.(props) ?? {})) {
      const track = tracks.value.find((candidate) => candidate.id === trackId);
      if (track) sounds[cue] = { src: track.url, durationSec: track.durationSec };
    }
    const images: Record<string, ResolvedImage> = {};
    for (const [key, id] of Object.entries(imageIds.value)) {
      const asset = imageAssets.value.get(id);
      if (asset?.kind === 'image') {
        images[key] = { kind: 'image', src: asset.url, width: asset.width ?? 0, height: asset.height ?? 0 };
      }
    }
    return {
      template,
      props,
      assets: { media: resolvedMedia, music: music.value, sounds, images },
      metadata: template.resolveMetadata(props),
    };
  });

  const summary = computed<OutputSummary>(() => {
    const { width, height, fps, durationInFrames } = input.value.metadata;
    return {
      output: template.output,
      width,
      height,
      fps,
      durationSec: durationInFrames / fps,
      slides: durationInFrames,
    };
  });

  return { input, summary };
};
