import type { UseQueryReturnType } from '@tanstack/vue-query';
import { refDebounced } from '@vueuse/core';
import type {
  PixabaySettingsDto,
  StockHitDto,
  StockMediaType,
  StockOrientation,
  StockProviderId,
} from '@vgen/shared';
import { computed, ref, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue';
import { stockKeyOf } from '@/lib/stock';
import type { ListPagingMode } from '@/lib/ui-types';
import type { ApiRequestError } from '@/queries/errors';
import { usePixabaySettingsQuery } from '@/queries/settings';
import { useStockSearchInfiniteQuery, useStockSearchQuery } from '@/queries/stock';
import { usePagingMode } from './usePagingMode';

const SEARCH_DEBOUNCE_MS = 400;

export interface StockSearchOptions {
  readonly provider: MaybeRefOrGetter<StockProviderId>;
  /** What may be searched (e.g. photos only for a photo slot); the first is the default. */
  readonly types: MaybeRefOrGetter<readonly StockMediaType[]>;
  /** Searches run only while this is true (the tab or dialog is open). */
  readonly enabled: MaybeRefOrGetter<boolean>;
}

export interface StockSearchState {
  /** Null while the service's settings load. */
  readonly configured: ComputedRef<boolean | null>;
  readonly types: ComputedRef<readonly StockMediaType[]>;
  readonly type: Ref<StockMediaType>;
  readonly search: Ref<string>;
  readonly orientation: Ref<StockOrientation>;
  readonly paging: Ref<ListPagingMode>;
  readonly page: Ref<number>;
  readonly pageCount: ComputedRef<number>;
  readonly total: ComputedRef<number>;
  readonly hasMore: ComputedRef<boolean>;
  /** Results on screen: the current page, or every page loaded since "Load more". */
  readonly hits: ComputedRef<readonly StockHitDto[]>;
  readonly loading: ComputedRef<boolean>;
  readonly loadingMore: ComputedRef<boolean>;
  readonly error: ComputedRef<ApiRequestError | null>;
  readonly loadMore: () => void;
  readonly toLatest: () => void;
  /** Clears the search and goes back to the first page. */
  readonly reset: () => void;
}

/** Whether each service has its key (a new service adds its settings query here). */
const useConfigured = (provider: MaybeRefOrGetter<StockProviderId>): ComputedRef<boolean | null> => {
  const settings: Readonly<Record<StockProviderId, UseQueryReturnType<PixabaySettingsDto, ApiRequestError>>> =
    { pixabay: usePixabaySettingsQuery() };
  return computed(() => {
    const data = settings[toValue(provider)].data.value;
    return data ? data.configured : null;
  });
};

/** A stock search: type, words, shape, numbered pages and "Load more" like the library. */
export const useStockSearch = (options: StockSearchOptions): StockSearchState => {
  const configured = useConfigured(options.provider);
  const types = computed(() => toValue(options.types));
  const type = ref<StockMediaType>(types.value[0] ?? 'photo');
  const search = ref('');
  const words = refDebounced(search, SEARCH_DEBOUNCE_MS);
  const orientation = ref<StockOrientation>('all');
  watch(types, (allowed) => {
    if (!allowed.includes(type.value)) type.value = allowed[0] ?? 'photo';
  });

  const provider = computed(() => toValue(options.provider));
  const filters = computed(() => ({
    type: type.value,
    q: words.value.trim(),
    orientation: type.value === 'photo' ? orientation.value : ('all' as const),
  }));
  const mode = usePagingMode(() => [provider.value, filters.value]);
  const enabled = computed(() => toValue(options.enabled) && configured.value === true);
  const pageQuery = useStockSearchQuery(
    provider,
    computed(() => ({ ...filters.value, page: mode.page.value })),
    () => enabled.value && !mode.scrolling.value,
  );
  const scrollQuery = useStockSearchInfiniteQuery(
    provider,
    filters,
    () => enabled.value && mode.scrolling.value,
    mode.startPage,
  );
  const lastPage = computed(() =>
    mode.scrolling.value ? scrollQuery.data.value?.pages.at(-1) : pageQuery.data.value,
  );

  return {
    configured,
    types,
    type,
    search,
    orientation,
    paging: mode.paging,
    page: mode.page,
    pageCount: computed(() => lastPage.value?.pageCount ?? 1),
    total: computed(() => lastPage.value?.total ?? 0),
    hasMore: computed(() =>
      mode.scrolling.value ? scrollQuery.hasNextPage.value : (lastPage.value?.hasMore ?? false),
    ),
    hits: computed(() => {
      if (!mode.scrolling.value) return pageQuery.data.value?.hits ?? [];
      // A page may repeat a file of the one before (results shift): the first one stays.
      const seen = new Set<string>();
      return (scrollQuery.data.value?.pages ?? []).flatMap((entry) =>
        entry.hits.filter((hit) => {
          const key = stockKeyOf(hit);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }),
      );
    }),
    loading: computed(() =>
      mode.scrolling.value ? scrollQuery.isLoading.value : pageQuery.isFetching.value,
    ),
    loadingMore: computed(() => scrollQuery.isFetchingNextPage.value),
    error: computed(() => (mode.scrolling.value ? scrollQuery.error.value : pageQuery.error.value)),
    loadMore: mode.loadMoreOf({
      loaded: () => scrollQuery.data.value?.pages.length ?? 0,
      hasNext: () => scrollQuery.hasNextPage.value,
      fetching: () => scrollQuery.isFetchingNextPage.value,
      fetchNext: () => void scrollQuery.fetchNextPage(),
    }),
    toLatest: mode.toLatest,
    reset: () => {
      search.value = '';
      orientation.value = 'all';
      type.value = types.value[0] ?? 'photo';
      mode.toLatest();
    },
  };
};
