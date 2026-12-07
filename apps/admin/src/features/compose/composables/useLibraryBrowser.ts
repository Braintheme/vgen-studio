import type { MediaLibraryItemDto, MediaLibraryQuery, MediaOrientation } from '@vgen/shared';
import type { PickerKindFilter } from '@/features/compose/types';
import { refDebounced } from '@vueuse/core';
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { uniqueById } from '@/lib/media-library';
import { useMediaLibraryInfiniteQuery, useMediaLibraryQuery, useMediaMonthsQuery } from '@/queries/media';
import type { LibraryPaging, PickerOption } from '@/features/compose/types';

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
  readonly months: ComputedRef<readonly PickerOption[]>;
  /** Pages (numbered) until "Load more"; then the list grows as it scrolls. */
  readonly paging: Ref<LibraryPaging>;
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
  const paging = ref<LibraryPaging>('pages');
  const page = ref(1);
  /** The page the growing list starts from. */
  const startPage = ref(1);

  const filters = computed(() => ({
    pageSize: PAGE_SIZE,
    sort: 'newest' as const,
    ...(kindFilter.value === 'all' ? {} : { kind: kindFilter.value }),
    ...(searchQuery.value.trim() ? { search: searchQuery.value.trim() } : {}),
    ...(month.value ? { month: month.value } : {}),
    ...(orientation.value ? { orientation: orientation.value } : {}),
  }));
  // Other filters show other files: start again from the first page.
  watch(filters, () => {
    page.value = 1;
    startPage.value = 1;
  });

  const pageQuery = useMediaLibraryQuery(
    computed<MediaLibraryQuery>(() => ({ ...filters.value, page: page.value })),
    computed(() => enabled.value && paging.value === 'pages'),
  );
  const scrollQuery = useMediaLibraryInfiniteQuery(
    filters,
    computed(() => enabled.value && paging.value === 'scroll'),
    startPage,
  );
  // "Load more" from numbered pages: once the growing list has its first page, add the next.
  const nextWhenReady = ref(false);
  watch(
    () => scrollQuery.data.value?.pages.length ?? 0,
    (loaded) => {
      if (!nextWhenReady.value || loaded === 0) return;
      nextWhenReady.value = false;
      if (scrollQuery.hasNextPage.value) void scrollQuery.fetchNextPage();
    },
  );
  const monthsQuery = useMediaMonthsQuery(
    () => (kindFilter.value === 'all' ? {} : { kind: kindFilter.value }),
    enabled,
  );
  const scrolling = computed(() => paging.value === 'scroll');
  const total = computed(() =>
    scrolling.value ? (scrollQuery.data.value?.pages.at(-1)?.total ?? 0) : (pageQuery.data.value?.total ?? 0),
  );

  return {
    search,
    kind: kindFilter,
    month,
    orientation,
    months: computed(() =>
      (monthsQuery.data.value ?? []).map((entry) => ({
        value: entry.month,
        label: `${monthLabel(entry.month)} (${String(entry.count)})`,
      })),
    ),
    paging,
    page,
    pageCount: computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE))),
    items: computed(() =>
      scrolling.value
        ? uniqueById(scrollQuery.data.value?.pages.flatMap((entry) => entry.items) ?? [])
        : (pageQuery.data.value?.items ?? []),
    ),
    total,
    hasMore: computed(() =>
      scrolling.value ? scrollQuery.hasNextPage.value : page.value * PAGE_SIZE < total.value,
    ),
    isLoading: computed(() => (scrolling.value ? scrollQuery.isLoading.value : pageQuery.isLoading.value)),
    isLoadingMore: computed(() => scrollQuery.isFetchingNextPage.value),
    loadMore: () => {
      if (!scrolling.value) {
        // The current page stays on top; the list grows from there.
        startPage.value = page.value;
        paging.value = 'scroll';
        nextWhenReady.value = true;
        return;
      }
      if (scrollQuery.hasNextPage.value && !scrollQuery.isFetchingNextPage.value) {
        void scrollQuery.fetchNextPage();
      }
    },
    toLatest: () => {
      paging.value = 'pages';
      page.value = 1;
      startPage.value = 1;
    },
    reset: () => {
      kindFilter.value = kind();
      search.value = '';
      month.value = null;
      orientation.value = null;
      paging.value = 'pages';
      page.value = 1;
      startPage.value = 1;
    },
  };
};
