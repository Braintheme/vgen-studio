import type { StockFragment, StockProviderId } from '@vgen/shared';
import { computed, ref, type Ref, type WritableComputedRef } from 'vue';
import { useNotify } from '@/composables/useNotify';
import { useStockBrowser, type StockBrowserState } from '@/composables/useStockBrowser';
import { DEFAULT_STOCK_PROVIDER, stockSourceOf, type StockSourceInfo } from '@/lib/stock';
import type { StockTileView } from '@/lib/ui-types';

export interface MediaStockState {
  /** The service whose dialog is open, or null. */
  readonly source: Ref<StockSourceInfo | null>;
  readonly open: WritableComputedRef<boolean>;
  readonly browser: StockBrowserState;
  readonly openFor: (provider: StockProviderId) => void;
  /** Imports a result (once for a whole file) or a part of a video into the library. */
  readonly add: (tile: StockTileView, fragment?: StockFragment) => Promise<void>;
}

/** Stock buttons on the Media page: search photos and videos and add them to the library. */
export const useMediaStock = (): MediaStockState => {
  const notify = useNotify();
  const source = ref<StockSourceInfo | null>(null);
  const browser = useStockBrowser({
    provider: () => source.value?.id ?? DEFAULT_STOCK_PROVIDER,
    types: ['photo', 'video'],
    enabled: () => source.value !== null,
  });
  return {
    source,
    open: computed({
      get: () => source.value !== null,
      set: (value) => {
        if (!value) source.value = null;
      },
    }),
    browser,
    openFor: (provider) => {
      source.value = stockSourceOf(provider);
    },
    add: async (tile, fragment) => {
      if (!fragment && tile.assetId) {
        notify.info(
          'Already in the library',
          `${tile.type === 'video' ? 'This video' : 'This photo'} was imported before.`,
        );
        return;
      }
      if (await browser.add(tile, fragment)) {
        notify.success(
          fragment ? 'Part added to the library' : 'Added to the library',
          `${tile.tags} · by ${tile.author} on ${stockSourceOf(tile.provider).label}`,
        );
      }
    },
  };
};
