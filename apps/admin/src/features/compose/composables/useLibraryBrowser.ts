import {
  MEDIA_GROUP_LIMIT,
  type MediaLibraryItemDto,
  type MediaLibraryQuery,
  type MediaOrientation,
} from '@vgen/shared';
import type { PickerKindFilter } from '@/features/compose/types';
import { refDebounced } from '@vueuse/core';
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { usePagingMode } from '@/composables/usePagingMode';
import { uniqueById } from '@/lib/media-library';
import { useMediaLibraryInfiniteQuery, useMediaLibraryQuery, useMediaMonthsQuery } from '@/queries/media';
import type { PickerOption } from '@/features/compose/types';
import type { ListPagingMode } from '@/lib/ui-types';

/** Files per page of the picker (a dialog: smaller than the media page). */
const PAGE_SIZE = 30;
/** Wait for a pause in typing before searching. */
const SEARCH_DEBOUNCE_MS = 300;

const MONTH_FORMAT = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** `2026-11` -> `November 2026`. */
const monthLabel = (month: string): string => MONTH_FORMAT.format(new Date(`${month}-01T00:00:00Z`));

export interface LibraryBrowserState {
  readonly search: Ref<string>;
  /** The slot's kind by default; `all` shows the other kind too (not selectable). */
  readonly kind: Ref<PickerKindFilter>;
  /** `null`: all dates. */
  readonly month: Ref<string | null>;
  /** `null`: any shape. */
  readonly orientation: Ref<MediaOrientation | null>;
  /** The open media group (only its files, all on one page), or `null`: the whole library. */
  readonly group: Ref<string | null>;
  readonly months: ComputedRef<readonly PickerOption[]>;
  /** Pages (numbered) until "Load more"; then the list grows as it scrolls. */
  readonly paging: Ref<ListPagingMode>;
  readonly page: Ref<number>;
  readonly pageCount: ComputedRef<number>;
  /** Files on screen: the current page, or every page loaded since "Load more". */
  readonly items: ComputedRef<readonly MediaLibraryItemDto[]>;
  readonly total: ComputedRef<number>;
  readonly hasMore: ComputedRef<boolean>;
  readonly isLoading: ComputedRef<boolean>;
  readonly isLoadingMore: ComputedRef<boolean>;
  /** Switches to the growing list (from the current page on) and loads the next page. */
  readonly loadMore: () => void;
  /** Back to numbered pages, at the first one (the newest files). */
  readonly toLatest: () => void;
  /** Clears the filters and goes back to the first page. */
  readonly reset: () => void;
}

/**
 * Browsing the media library in a dialog: filters (name, month, shape), numbered pages, and
 * "Load more", after which the next pages load on scroll.
 */
export const useLibraryBrowser = (
  /** The filter to start from (`all` for a slot of photos and videos). */
  kind: () => PickerKindFilter,
  enabled: Readonly<Ref<boolean>>,
): LibraryBrowserState => {
  const search = ref('');
  const kindFilter = ref<PickerKindFilter>(kind());
  const searchQuery = refDebounced(search, SEARCH_DEBOUNCE_MS);
  const month = ref<string | null>(null);
  const orientation = ref<MediaOrientation | null>(null);
  const group = ref<string | null>(null);
  // A group holds at most MEDIA_GROUP_LIMIT files: one page shows all of them.
  const pageSize = computed(() => (group.value ? MEDIA_GROUP_LIMIT : PAGE_SIZE));
  const filters = computed(() => ({
    pageSize: pageSize.value,
    sort: 'newest' as const,
    ...(kindFilter.value === 'all' ? {} : { kind: kindFilter.value }),
    ...(searchQuery.value.trim() ? { search: searchQuery.value.trim() } : {}),
    ...(month.value ? { month: month.value } : {}),
    ...(orientation.value ? { orientation: orientation.value } : {}),
    ...(group.value ? { groupId: group.value } : {}),
  }));
  // Other filters show other files: start again from the first page.
  const { paging, page, startPage, scrolling, toLatest, loadMoreOf } = usePagingMode(filters);

  const pageQuery = useMediaLibraryQuery(
    computed<MediaLibraryQuery>(() => ({ ...filters.value, page: page.value })),
    computed(() => enabled.value && paging.value === 'pages'),
  );
  const scrollQuery = useMediaLibraryInfiniteQuery(
    filters,
    computed(() => enabled.value && paging.value === 'scroll'),
    startPage,
  );
  const loadMore = loadMoreOf({
    loaded: () => scrollQuery.data.value?.pages.length ?? 0,
    hasNext: () => scrollQuery.hasNextPage.value,
    fetching: () => scrollQuery.isFetchingNextPage.value,
    fetchNext: () => void scrollQuery.fetchNextPage(),
  });
  const monthsQuery = useMediaMonthsQuery(
    () => (kindFilter.value === 'all' ? {} : { kind: kindFilter.value }),
    enabled,
  );
  const total = computed(() =>
    scrolling.value ? (scrollQuery.data.value?.pages.at(-1)?.total ?? 0) : (pageQuery.data.value?.total ?? 0),
  );

  return {
    search,
    kind: kindFilter,
    month,
    orientation,
    group,
    months: computed(() =>
      (monthsQuery.data.value ?? []).map((entry) => ({
        value: entry.month,
        label: `${monthLabel(entry.month)} (${String(entry.count)})`,
      })),
    ),
    paging,
    page,
    pageCount: computed(() => Math.max(1, Math.ceil(total.value / pageSize.value))),
    items: computed(() =>
      scrolling.value
        ? uniqueById(scrollQuery.data.value?.pages.flatMap((entry) => entry.items) ?? [])
        : (pageQuery.data.value?.items ?? []),
    ),
    total,
    hasMore: computed(() =>
      scrolling.value ? scrollQuery.hasNextPage.value : page.value * pageSize.value < total.value,
    ),
    isLoading: computed(() => (scrolling.value ? scrollQuery.isLoading.value : pageQuery.isLoading.value)),
    isLoadingMore: computed(() => scrollQuery.isFetchingNextPage.value),
    loadMore,
    toLatest,
    reset: () => {
      kindFilter.value = kind();
      search.value = '';
      month.value = null;
      orientation.value = null;
      group.value = null;
      toLatest();
    },
  };
};
