import { ref, type Ref } from 'vue';
import { useNotify } from '@/composables/useNotify';
import { usePixabayBrowser, type PixabayBrowserState } from '@/composables/usePixabayBrowser';
import type { PixabayTileView } from '@/lib/ui-types';

export interface MediaPixabayState {
  readonly open: Ref<boolean>;
  readonly browser: PixabayBrowserState;
  /** Imports a result into the library (once). */
  readonly importTile: (tile: PixabayTileView) => Promise<void>;
}

/** "Pixabay" on the Media page: search stock photos and videos and add them to the library. */
export const useMediaPixabay = (): MediaPixabayState => {
  const open = ref(false);
  const notify = useNotify();
  const browser = usePixabayBrowser({ types: ['photo', 'video'], enabled: open });
  return {
    open,
    browser,
    importTile: async (tile) => {
      if (tile.imported) {
        notify.info(
          'Already in the library',
          `${tile.type === 'video' ? 'This video' : 'This photo'} was imported before.`,
        );
        return;
      }
      if (await browser.assetOf(tile)) {
        notify.success('Added to the library', `${tile.tags} · by ${tile.author} on Pixabay`);
      }
    },
  };
};
