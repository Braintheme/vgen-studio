import type { StockFragment, StockHitDto } from '@vgen/shared';
import { computed, reactive, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue';
import { stockKeyOf, stockSourceOf, toStockTile } from '@/lib/stock';
import type { StockTileView } from '@/lib/ui-types';
import { useStockImportMutation } from '@/queries/stock';
import { useNotify } from './useNotify';
import { useStockSearch, type StockSearchOptions, type StockSearchState } from './useStockSearch';

/** How the preview dialog opens a video: to add it whole, or to pick a part of it. */
export type StockPreviewMode = 'whole' | 'fragment';

/** Near the end of the loaded list, the preview's "Next" loads more (growing list only). */
const PRELOAD_BEFORE_END = 3;

export interface StockBrowserOptions extends StockSearchOptions {
  /** Library ids picked in the media dialog (tiles of those files show as selected). */
  readonly selected?: MaybeRefOrGetter<readonly string[]>;
}

export interface StockBrowserState extends StockSearchState {
  readonly tiles: ComputedRef<readonly StockTileView[]>;
  /** The tile in the preview dialog (null: closed). */
  readonly preview: ComputedRef<StockTileView | null>;
  readonly previewMode: Ref<StockPreviewMode>;
  readonly canPrevious: ComputedRef<boolean>;
  readonly canNext: ComputedRef<boolean>;
  readonly openPreview: (tile: StockTileView, mode?: StockPreviewMode) => void;
  readonly closePreview: () => void;
  readonly step: (delta: -1 | 1) => void;
  /**
   * The library file of a tile: the whole file (imported now unless it was before) or a new
   * file of a part of a video; null on failure (an error is shown).
   */
  readonly add: (tile: StockTileView, fragment?: StockFragment) => Promise<string | null>;
}

/** A stock search plus the preview dialog and imports into the library. */
export const useStockBrowser = (options: StockBrowserOptions): StockBrowserState => {
  const search = useStockSearch(options);
  const notify = useNotify();
  const importMutation = useStockImportMutation();
  /** Imports running per tile (a whole file and parts may run at once). */
  const running = reactive(new Map<string, number>());
  /** Whole files imported while the browser is open (before the search refreshes). */
  const imported = reactive(new Map<string, string>());
  const previewKey = ref<string | null>(null);
  const previewMode = ref<StockPreviewMode>('whole');

  const assetIdOf = (hit: StockHitDto): string | null => hit.assetId ?? imported.get(stockKeyOf(hit)) ?? null;
  const tiles = computed(() => {
    const selected = new Set(toValue(options.selected) ?? []);
    return search.hits.value.map((hit) => {
      const assetId = assetIdOf(hit);
      return toStockTile(hit, {
        assetId,
        importing: (running.get(stockKeyOf(hit)) ?? 0) > 0,
        selected: assetId !== null && selected.has(assetId),
      });
    });
  });
  const previewIndex = computed(() => tiles.value.findIndex((tile) => tile.key === previewKey.value));
  const track = (key: string, delta: number): void => {
    const next = (running.get(key) ?? 0) + delta;
    if (next > 0) running.set(key, next);
    else running.delete(key);
  };

  return {
    ...search,
    tiles,
    preview: computed(() => tiles.value[previewIndex.value] ?? null),
    previewMode,
    canPrevious: computed(() => previewIndex.value > 0),
    canNext: computed(() => previewIndex.value >= 0 && previewIndex.value < tiles.value.length - 1),
    openPreview: (tile, mode = 'whole') => {
      previewMode.value = tile.type === 'video' ? mode : 'whole';
      previewKey.value = tile.key;
    },
    closePreview: () => {
      previewKey.value = null;
    },
    step: (delta) => {
      const index = previewIndex.value + delta;
      const tile = tiles.value[index];
      if (!tile) return;
      previewKey.value = tile.key;
      if (tile.type !== 'video') previewMode.value = 'whole';
      if (index >= tiles.value.length - PRELOAD_BEFORE_END && search.paging.value === 'scroll') {
        search.loadMore();
      }
    },
    add: async (tile, fragment) => {
      if (!fragment && tile.assetId) return tile.assetId;
      track(tile.key, 1);
      try {
        const asset = await importMutation.mutateAsync({
          provider: tile.provider,
          request: { type: tile.type, id: tile.id, ...(fragment ? { fragment } : {}) },
        });
        if (!fragment) imported.set(tile.key, asset.id);
        return asset.id;
      } catch (error) {
        notify.error(`Could not import from ${stockSourceOf(tile.provider).label}`, error);
        return null;
      } finally {
        track(tile.key, -1);
      }
    },
  };
};
