import { refDebounced } from '@vueuse/core';
import {
  PIXABAY_MAX_PAGE,
  PIXABAY_PAGE_SIZE,
  type MediaAssetDto,
  type PixabayHitDto,
  type PixabayMediaType,
  type PixabaySearchQuery,
} from '@vgen/shared';
import {
  computed,
  reactive,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue';
import { formatDuration } from '@/lib/format';
import type { PixabayTileView } from '@/lib/ui-types';
import type { ApiRequestError } from '@/queries/errors';
import { usePixabayImportMutation, usePixabaySearchQuery } from '@/queries/pixabay';
import { usePixabaySettingsQuery } from '@/queries/settings';
import { useNotify } from './useNotify';

const SEARCH_DEBOUNCE_MS = 400;

export type PixabayOrientation = PixabaySearchQuery['orientation'];

export interface PixabayBrowserOptions {
  /** What may be searched (e.g. photos only for a photo slot); the first is the default. */
  readonly types: MaybeRefOrGetter<readonly PixabayMediaType[]>;
  /** Searches run only while this is true (the tab or dialog is open). */
  readonly enabled: MaybeRefOrGetter<boolean>;
  /** Library ids picked in the media dialog (tiles of those files show as selected). */
  readonly selected?: MaybeRefOrGetter<readonly string[]>;
}

export interface PixabayBrowserState {
  /** Null while the settings load. */
  readonly configured: ComputedRef<boolean | null>;
  readonly types: ComputedRef<readonly PixabayMediaType[]>;
  readonly type: Ref<PixabayMediaType>;
  readonly search: Ref<string>;
  readonly orientation: Ref<PixabayOrientation>;
  readonly page: Ref<number>;
  readonly pageCount: ComputedRef<number>;
  readonly total: ComputedRef<number>;
  readonly tiles: ComputedRef<readonly PixabayTileView[]>;
  readonly loading: ComputedRef<boolean>;
  readonly error: ComputedRef<ApiRequestError | null>;
  /** The library file of a tile: imported now if it is not in the library yet; null on failure. */
  readonly assetOf: (tile: PixabayTileView) => Promise<string | null>;
  /** Clears the search and goes back to the first page. */
  readonly reset: () => void;
}

const keyOf = (type: PixabayMediaType, id: number): string => `${type}-${String(id)}`;

/** Searching Pixabay and importing results into the media library. */
export const usePixabayBrowser = (options: PixabayBrowserOptions): PixabayBrowserState => {
  const settings = usePixabaySettingsQuery();
  const notify = useNotify();
  const importMutation = usePixabayImportMutation();
  const types = computed(() => toValue(options.types));
  const type = ref<PixabayMediaType>(types.value[0] ?? 'photo');
  const search = ref('');
  const query = refDebounced(search, SEARCH_DEBOUNCE_MS);
  const orientation = ref<PixabayOrientation>('all');
  const page = ref(1);
  const importing = reactive(new Set<string>());
  /** Files imported while the browser is open (before the search refreshes). */
  const imported = reactive(new Map<string, string>());

  watch(types, (allowed) => {
    if (!allowed.includes(type.value)) type.value = allowed[0] ?? 'photo';
  });
  watch([type, query, orientation], () => {
    page.value = 1;
  });

  const configured = computed(() => (settings.data.value ? settings.data.value.configured : null));
  const result = usePixabaySearchQuery(
    computed(() => ({
      type: type.value,
      q: query.value.trim(),
      page: page.value,
      orientation: type.value === 'photo' ? orientation.value : 'all',
    })),
    () => toValue(options.enabled) && configured.value === true,
  );

  const assetIdOf = (hit: PixabayHitDto): string | null =>
    hit.assetId ?? imported.get(keyOf(hit.type, hit.id)) ?? null;

  const tiles = computed<PixabayTileView[]>(() => {
    const selected = new Set(toValue(options.selected) ?? []);
    return (result.data.value?.hits ?? []).map((hit) => {
      const assetId = assetIdOf(hit);
      return {
        key: keyOf(hit.type, hit.id),
        id: hit.id,
        type: hit.type,
        thumbUrl: hit.thumbUrl,
        previewUrl: hit.type === 'video' ? hit.previewUrl : null,
        sizeLabel: `${String(hit.width)}×${String(hit.height)}`,
        durationLabel: hit.durationSec === null ? null : formatDuration(hit.durationSec),
        author: hit.author,
        pageUrl: hit.pageUrl,
        tags: hit.tags,
        imported: assetId !== null,
        importing: importing.has(keyOf(hit.type, hit.id)),
        selected: assetId !== null && selected.has(assetId),
      };
    });
  });

  return {
    configured,
    types,
    type,
    search,
    orientation,
    page,
    // Pixabay serves the first 500 results of a search.
    pageCount: computed(() =>
      Math.max(1, Math.min(Math.ceil((result.data.value?.total ?? 0) / PIXABAY_PAGE_SIZE), PIXABAY_MAX_PAGE)),
    ),
    total: computed(() => result.data.value?.total ?? 0),
    tiles,
    loading: computed(() => result.isFetching.value),
    error: computed(() => result.error.value),
    assetOf: async (tile) => {
      const hit = result.data.value?.hits.find(
        (candidate) => candidate.type === tile.type && candidate.id === tile.id,
      );
      const known = hit ? assetIdOf(hit) : null;
      if (known) return known;
      if (importing.has(tile.key)) return null;
      importing.add(tile.key);
      try {
        const asset: MediaAssetDto = await importMutation.mutateAsync({ type: tile.type, id: tile.id });
        imported.set(tile.key, asset.id);
        return asset.id;
      } catch (error) {
        notify.error('Could not import from Pixabay', error);
        return null;
      } finally {
        importing.delete(tile.key);
      }
    },
    reset: () => {
      search.value = '';
      orientation.value = 'all';
      type.value = types.value[0] ?? 'photo';
      page.value = 1;
    },
  };
};
