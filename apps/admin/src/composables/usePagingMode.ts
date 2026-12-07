import { computed, ref, watch, type ComputedRef, type Ref, type WatchSource } from 'vue';
import type { ListPagingMode } from '@/lib/ui-types';

/** The growing list (an infinite query) as the paging needs it. */
export interface GrowingList {
  /** Pages loaded so far. */
  readonly loaded: () => number;
  readonly hasNext: () => boolean;
  readonly fetching: () => boolean;
  readonly fetchNext: () => void;
}

export interface PagingModeState {
  readonly paging: Ref<ListPagingMode>;
  readonly page: Ref<number>;
  /** The page the growing list starts from (the page on screen when "Load more" was clicked). */
  readonly startPage: Ref<number>;
  readonly scrolling: ComputedRef<boolean>;
  /** Back to numbered pages, at the first one. */
  readonly toLatest: () => void;
  /**
   * "Load more" for `list`: from numbered pages it switches to the growing list (the current
   * page stays on top) and adds the next page once the list has its first; then the next page.
   */
  readonly loadMoreOf: (list: GrowingList) => () => void;
}

/**
 * Numbered pages until "Load more", then one list that grows on scroll: the media library
 * picker and the stock search page the same way. Other filters (`resetOn`) start again at page 1.
 */
export const usePagingMode = (resetOn: WatchSource): PagingModeState => {
  const paging = ref<ListPagingMode>('pages');
  const page = ref(1);
  const startPage = ref(1);
  watch(resetOn, () => {
    page.value = 1;
    startPage.value = 1;
  });
  const scrolling = computed(() => paging.value === 'scroll');

  return {
    paging,
    page,
    startPage,
    scrolling,
    toLatest: () => {
      paging.value = 'pages';
      page.value = 1;
      startPage.value = 1;
    },
    loadMoreOf: (list) => {
      const nextWhenReady = ref(false);
      watch(list.loaded, (loaded) => {
        if (!nextWhenReady.value || loaded === 0) return;
        nextWhenReady.value = false;
        if (list.hasNext()) list.fetchNext();
      });
      return () => {
        if (!scrolling.value) {
          startPage.value = page.value;
          paging.value = 'scroll';
          nextWhenReady.value = true;
          return;
        }
        if (list.hasNext() && !list.fetching()) list.fetchNext();
      };
    },
  };
};
