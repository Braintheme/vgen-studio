<script setup lang="ts">
import { ArrowUp } from '@lucide/vue';
import ListPaging from '@/components/common/ListPaging.vue';
import { Button } from '@/components/ui/button';
import type { ListPagingMode } from '@/lib/ui-types';

/**
 * Under the Media page's grid, as in the media dialog: numbered pages and "Load more", after
 * which the list grows on scroll; "Jump to latest" goes back to page 1 at the top.
 */
defineProps<{
  paging: ListPagingMode;
  pageCount: number;
  hasMore: boolean;
  loadingMore: boolean;
  countLabel: string;
}>();

const emit = defineEmits<{
  loadMore: [];
  toLatest: [];
}>();
const page = defineModel<number>('page', { required: true });
</script>

<template>
  <ListPaging
    v-model:page="page"
    :paging="paging"
    :page-count="pageCount"
    :has-more="hasMore"
    :loading-more="loadingMore"
    :count-label="countLabel"
    @load-more="emit('loadMore')"
  />
  <Button
    v-if="paging === 'scroll'"
    size="sm"
    class="sticky bottom-4 left-full mt-2 shadow-md"
    @click="emit('toLatest')"
  >
    <ArrowUp /> Jump to latest
  </Button>
</template>
