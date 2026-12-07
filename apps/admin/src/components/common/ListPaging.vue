<script setup lang="ts">
import { useIntersectionObserver } from '@vueuse/core';
import { computed, useTemplateRef } from 'vue';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { pageWindow } from '@/lib/page-window';
import type { ListPagingMode } from '@/lib/ui-types';

/**
 * Under a grid of files (the library, a stock search): numbered pages and "Load more". After
 * "Load more" the pages go away and the next files load by themselves when the end of the list
 * scrolls into view.
 */
const props = defineProps<{
  paging: ListPagingMode;
  pageCount: number;
  hasMore: boolean;
  loadingMore: boolean;
  /** "30 of 1103 photos". */
  countLabel: string;
}>();

const emit = defineEmits<{
  loadMore: [];
}>();
const page = defineModel<number>('page', { required: true });

const pages = computed(() => pageWindow(page.value, props.pageCount));
const sentinel = useTemplateRef<HTMLElement>('sentinel');
useIntersectionObserver(
  sentinel,
  ([entry]) => {
    if (entry?.isIntersecting && props.paging === 'scroll' && props.hasMore && !props.loadingMore) {
      emit('loadMore');
    }
  },
  // Start loading a little before the end shows.
  { rootMargin: '0px 0px 400px 0px' },
);
</script>

<template>
  <div class="mt-6 grid justify-items-center gap-3">
    <nav
      v-if="paging === 'pages' && pageCount > 1"
      class="flex flex-wrap items-center justify-center gap-1"
      aria-label="Pages"
    >
      <template v-for="(entry, index) in pages" :key="entry ?? `gap-${index}`">
        <span v-if="entry === null" class="px-1 text-muted-foreground">…</span>
        <Button
          v-else
          :variant="entry === page ? 'default' : 'outline'"
          size="sm"
          class="min-w-8 tabular-nums"
          :aria-current="entry === page ? 'page' : undefined"
          @click="page = entry"
        >
          {{ entry }}
        </Button>
      </template>
    </nav>
    <Button v-if="paging === 'pages' && hasMore" variant="outline" @click="emit('loadMore')">
      Load more
    </Button>
    <div v-if="paging === 'scroll'" ref="sentinel" class="flex h-8 items-center">
      <Spinner v-if="loadingMore" />
      <span v-else-if="!hasMore" class="text-xs text-muted-foreground">That's all</span>
    </div>
    <span class="text-xs text-muted-foreground tabular-nums">{{ countLabel }}</span>
  </div>
</template>
