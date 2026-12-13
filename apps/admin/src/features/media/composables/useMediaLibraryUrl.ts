import { computed, nextTick, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  parseMediaLibraryQuery,
  sameMediaLibraryQuery,
  toMediaLibraryQuery,
  type MediaLibraryUrlState,
} from '@/lib/media-library-url';
import type { MediaLibraryQuery } from '@vgen/shared';
import type { DayRange } from '@/lib/day-range';
import type { LibraryKindFilter } from '@/features/media/types';

export interface MediaLibraryUrlRefs {
  readonly kind: Ref<LibraryKindFilter>;
  readonly sort: Ref<MediaLibraryQuery['sort']>;
  readonly groupId: Ref<string | null>;
  readonly taken: Ref<DayRange | null>;
  readonly page: Ref<number>;
}

export interface MediaLibraryUrl {
  /** The state in the URL when the page opened: the refs start from it. */
  readonly initial: MediaLibraryUrlState;
  /**
   * Keeps the refs and the URL in step: every change is written to the URL (replacing the entry,
   * no history step), and a new URL on the same page (the sidebar link) is read back.
   */
  readonly bind: (refs: MediaLibraryUrlRefs) => void;
}

/** The Media page's view, sort, open group, date taken and page in the URL query: links and reloads keep them. */
export const useMediaLibraryUrl = (): MediaLibraryUrl => {
  const route = useRoute();
  const router = useRouter();
  const routeQuery = (): Record<string, string> => toMediaLibraryQuery(parseMediaLibraryQuery(route.query));

  return {
    initial: parseMediaLibraryQuery(route.query),
    bind: (refs) => {
      refs.page.value = parseMediaLibraryQuery(route.query).page;
      // While a new URL is read back, the refs pass through other states (page 1 after a filter
      // change): those must not be written over the URL being applied.
      let applying = false;
      const current = computed(() =>
        toMediaLibraryQuery({
          kind: refs.kind.value,
          sort: refs.sort.value,
          groupId: refs.groupId.value,
          taken: refs.taken.value,
          page: refs.page.value,
        }),
      );
      watch(current, (query) => {
        if (!applying && !sameMediaLibraryQuery(query, routeQuery())) void router.replace({ query });
      });
      watch(
        () => route.query,
        async (query) => {
          const next = parseMediaLibraryQuery(query);
          if (sameMediaLibraryQuery(toMediaLibraryQuery(next), current.value)) return;
          applying = true;
          try {
            refs.kind.value = next.kind;
            refs.sort.value = next.sort;
            refs.groupId.value = next.groupId;
            refs.taken.value = next.taken;
            // Other filters send the list back to page 1 first: the page from the URL comes after.
            await nextTick();
            refs.page.value = next.page;
            await nextTick();
          } finally {
            applying = false;
          }
        },
      );
    },
  };
};
