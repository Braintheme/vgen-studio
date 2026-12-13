import type { MediaDays, MediaLibraryItemDto, MediaLibraryQuery } from '@vgen/shared';
import { computed, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue';
import { useDraftMediaUsage } from '@/composables/useDraftMediaUsage';
import { usePagingMode } from '@/composables/usePagingMode';
import { useMediaPreview, type MediaPreviewState } from '@/composables/useMediaPreview';
import { formatBytes } from '@/lib/format';
import { summarizeSelection, toMediaTiles, uniqueById, type SelectionSummary } from '@/lib/media-library';
import { toMediaPreview } from '@/lib/media-preview';
import { rangeSelect } from '@/lib/range-select';
import type { ListPagingMode, MediaPreviewView, MediaTileView } from '@/lib/ui-types';
import type { ApiRequestError } from '@/queries/errors';
import type { DayRange } from '@/lib/day-range';
import { useMediaDaysQuery, useMediaLibraryInfiniteQuery, useMediaLibraryQuery } from '@/queries/media';
import { MEDIA_PAGE_SIZE } from '@/features/media/constants';
import { useMediaLibraryUrl } from '@/features/media/composables/useMediaLibraryUrl';
import type { LibraryKindFilter } from '@/features/media/types';

export interface MediaLibraryState {
  readonly kind: Ref<LibraryKindFilter>;
  /** In the Groups view: the open group (its files are listed); null = the group cards. */
  readonly groupId: Ref<string | null>;
  /** The Groups view shows group cards, not files. */
  readonly showsGroupCards: ComputedRef<boolean>;
  readonly sort: Ref<MediaLibraryQuery['sort']>;
  /** The date taken filter (`null`: any date) and the days with files for its calendar. */
  readonly taken: Ref<DayRange | null>;
  readonly takenDays: ComputedRef<MediaDays>;
  /** Pages (numbered) until "Load more"; then the list grows as it scrolls (as in the media dialog). */
  readonly paging: Ref<ListPagingMode>;
  readonly page: Ref<number>;
  readonly pageCount: ComputedRef<number>;
  /** Files on screen: the current page, or every page loaded since "Load more". */
  readonly tiles: ComputedRef<readonly MediaTileView[]>;
  readonly total: ComputedRef<number>;
  readonly hasMore: ComputedRef<boolean>;
  /** "48 of 1103 files": under the grid. */
  readonly countLabel: ComputedRef<string>;
  readonly isLoadingMore: ComputedRef<boolean>;
  /** Switches to the growing list (from the current page on) and loads the next page. */
  readonly loadMore: () => void;
  /** Back to numbered pages, at the first one. */
  readonly toLatest: () => void;
  /** "109 files · 1.9 GB" for the current filter. */
  readonly totalLabel: ComputedRef<string>;
  readonly isLoading: ComputedRef<boolean>;
  readonly error: ComputedRef<ApiRequestError | null>;
  readonly retry: () => void;
  /** Media id -> templates whose drafts hold it. */
  readonly draftUsage: ComputedRef<ReadonlyMap<string, readonly string[]>>;
  readonly selectedIds: ComputedRef<readonly string[]>;
  readonly selection: ComputedRef<SelectionSummary>;
  /** `range` (Shift): selects from the last clicked file to this one. */
  readonly toggle: (id: string, range?: boolean) => void;
  /** Selects every file on screen. */
  readonly selectPage: () => void;
  readonly clearSelection: () => void;
  /** Selects these files (e.g. just uploaded), replacing the selection. */
  readonly selectOnly: (items: readonly MediaLibraryItemDto[]) => void;
  /** The file opened large (previous / next over the page). */
  readonly preview: MediaPreviewState;
  readonly previewItem: ComputedRef<MediaPreviewView | null>;
}

/** The media page's list: filters, pages, draft usage and a selection kept across pages. */
export const useMediaLibrary = (): MediaLibraryState => {
  // The view, sort, open group and page live in the URL too (links and reloads keep them).
  const url = useMediaLibraryUrl();
  const kind = ref<LibraryKindFilter>(url.initial.kind);
  const sort = ref<MediaLibraryQuery['sort']>(url.initial.sort);
  const groupId = ref<string | null>(url.initial.groupId);
  const taken = ref<DayRange | null>(url.initial.taken);
  // A group is opened from the Groups view only: leaving the view closes it.
  watch(kind, (next) => {
    if (next !== 'groups') groupId.value = null;
  });
  const showsGroupCards = computed(() => kind.value === 'groups' && groupId.value === null);

  const filters = computed(() => ({
    pageSize: MEDIA_PAGE_SIZE,
    sort: sort.value,
    ...(kind.value === 'image' || kind.value === 'video' ? { kind: kind.value } : {}),
    ...(kind.value === 'groups' && groupId.value ? { groupId: groupId.value } : {}),
    ...(taken.value ? { takenFrom: taken.value.from, takenTo: taken.value.to } : {}),
  }));
  const daysQuery = useMediaDaysQuery(
    () => ({
      ...(kind.value === 'image' || kind.value === 'video' ? { kind: kind.value } : {}),
      ...(kind.value === 'groups' && groupId.value ? { groupId: groupId.value } : {}),
    }),
    () => !showsGroupCards.value,
  );
  // Other filters show other files: start again from the first page.
  const { paging, page, startPage, scrolling, toLatest, loadMoreOf } = usePagingMode(filters);
  url.bind({ kind, sort, groupId, taken, page });
  const query = useMediaLibraryQuery(
    computed<MediaLibraryQuery>(() => ({ ...filters.value, page: page.value })),
    () => !showsGroupCards.value && !scrolling.value,
  );
  const scrollQuery = useMediaLibraryInfiniteQuery(
    filters,
    () => !showsGroupCards.value && scrolling.value,
    startPage,
  );
  const loadMore = loadMoreOf({
    loaded: () => scrollQuery.data.value?.pages.length ?? 0,
    hasNext: () => scrollQuery.hasNextPage.value,
    fetching: () => scrollQuery.isFetchingNextPage.value,
    fetchNext: () => void scrollQuery.fetchNextPage(),
  });
  /** The newest page answer (the totals of the current filter). */
  const latest = computed(() => (scrolling.value ? scrollQuery.data.value?.pages.at(-1) : query.data.value));
  const total = computed(() => latest.value?.total ?? 0);
  // A page past the end (its files deleted, or a link to page 99) goes to the last page.
  watch(
    () => query.data.value,
    (data) => {
      if (!data || scrolling.value || data.items.length > 0 || data.total === 0) return;
      const last = Math.ceil(data.total / MEDIA_PAGE_SIZE);
      if (page.value > last) page.value = last;
    },
  );
  const draftUsage = useDraftMediaUsage();
  // Selected files with what is needed to describe them, whatever page they are on.
  const selected = shallowRef<ReadonlyMap<string, MediaLibraryItemDto>>(new Map());
  const items = computed(() =>
    scrolling.value
      ? uniqueById(scrollQuery.data.value?.pages.flatMap((entry) => entry.items) ?? [])
      : (query.data.value?.items ?? []),
  );

  /** The last file clicked without Shift: where a Shift-click range starts. */
  let anchor: string | null = null;
  const toggle = (id: string, range = false): void => {
    const next = new Map(selected.value);
    const ranged = range
      ? rangeSelect({
          order: items.value.map((item) => item.id),
          selected: [...next.keys()],
          anchor,
          target: id,
          room: Number.POSITIVE_INFINITY,
        })
      : null;
    if (ranged) {
      ranged.forEach((rangeId) => {
        const item = items.value.find((candidate) => candidate.id === rangeId);
        if (item && !next.has(rangeId)) next.set(rangeId, item);
      });
    } else {
      const item = items.value.find((candidate) => candidate.id === id);
      if (next.has(id)) next.delete(id);
      else if (item) next.set(id, item);
      anchor = id;
    }
    selected.value = next;
  };

  const preview = useMediaPreview(() => items.value.map((item) => item.id));

  return {
    kind,
    groupId,
    showsGroupCards,
    sort,
    taken,
    takenDays: computed(() => daysQuery.data.value ?? []),
    paging,
    page,
    pageCount: computed(() => Math.max(1, Math.ceil(total.value / MEDIA_PAGE_SIZE))),
    tiles: computed(() => toMediaTiles(items.value, draftUsage.value, new Set(selected.value.keys()))),
    total,
    hasMore: computed(() =>
      scrolling.value ? scrollQuery.hasNextPage.value : page.value * MEDIA_PAGE_SIZE < total.value,
    ),
    countLabel: computed(() => `${String(items.value.length)} of ${String(total.value)} files`),
    isLoadingMore: computed(() => scrollQuery.isFetchingNextPage.value),
    loadMore,
    toLatest: () => {
      window.scrollTo({ top: 0 });
      toLatest();
    },
    totalLabel: computed(() => {
      const data = latest.value;
      return data ? `${String(data.total)} files · ${formatBytes(data.totalBytes)}` : '';
    }),
    isLoading: computed(() => (scrolling.value ? scrollQuery.isLoading.value : query.isLoading.value)),
    error: computed(() => (scrolling.value ? scrollQuery.error.value : query.error.value)),
    retry: () => {
      void (scrolling.value ? scrollQuery.refetch() : query.refetch());
    },
    draftUsage,
    selectedIds: computed(() => [...selected.value.keys()]),
    selection: computed(() => summarizeSelection(selected.value.values(), draftUsage.value)),
    toggle,
    selectPage: () => {
      const next = new Map(selected.value);
      items.value.forEach((item) => next.set(item.id, item));
      selected.value = next;
    },
    clearSelection: () => {
      selected.value = new Map();
    },
    selectOnly: (next) => {
      selected.value = new Map(next.map((item) => [item.id, item]));
    },
    preview,
    previewItem: computed(() => {
      const id = preview.openId.value;
      const item = id === null ? undefined : items.value.find((candidate) => candidate.id === id);
      return item ? toMediaPreview(item, selected.value.has(item.id)) : null;
    }),
  };
};
