<script setup lang="ts">
import type { StockMediaType, StockOrientation } from '@vgen/shared';
import { ArrowUp, KeyRound, Search } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import EmptyState from '@/components/common/EmptyState.vue';
import ListPaging from '@/components/common/ListPaging.vue';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ROUTE_PATHS } from '@/lib/routes';
import type { ListPagingMode, StockTileView } from '@/lib/ui-types';
import StockTile from './StockTile.vue';
import StockToolbar from './StockToolbar.vue';

/**
 * A stock search (Pixabay, …): type, words, shape, a grid of results with the library's paging
 * (numbered pages, "Load more", then on scroll). Tiles preview, import or (videos) trim.
 */
const props = defineProps<{
  /** Null while the settings load; false: a link to Settings instead of the search. */
  configured: boolean | null;
  sourceLabel: string;
  /** Under the results: who made the files. */
  credit: string;
  types: readonly StockMediaType[];
  tiles: readonly StockTileView[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  total: number;
  paging: ListPagingMode;
  pageCount: number;
  hasMore: boolean;
  /** The media dialog: files in the library can be selected. */
  selectable: boolean;
}>();

const emit = defineEmits<{
  preview: [tile: StockTileView];
  trim: [tile: StockTileView];
  add: [tile: StockTileView];
  toggle: [tile: StockTileView];
  loadMore: [];
  toLatest: [];
}>();

const type = defineModel<StockMediaType>('type', { required: true });
const search = defineModel<string>('search', { required: true });
const orientation = defineModel<StockOrientation>('orientation', { required: true });
const page = defineModel<number>('page', { required: true });

const SKELETONS = 12;
const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5';

const nouns = computed(() => (type.value === 'video' ? 'videos' : 'photos'));
const countLabel = computed(
  () => `${String(props.tiles.length)} of ${String(props.total)} ${nouns.value} · ${props.credit}`,
);
const root = useTemplateRef<HTMLElement>('root');
const toLatest = (): void => {
  root.value?.scrollIntoView({ block: 'start' });
  emit('toLatest');
};
</script>

<template>
  <div v-if="configured === null" :class="GRID">
    <Skeleton v-for="index in SKELETONS" :key="index" class="aspect-square rounded-lg" />
  </div>
  <EmptyState
    v-else-if="!configured"
    :icon="KeyRound"
    :title="`${sourceLabel} is not set up`"
    :description="`Add a free ${sourceLabel} API key in Settings to search stock photos and videos.`"
  >
    <template #actions>
      <Button as-child variant="outline">
        <RouterLink :to="ROUTE_PATHS.settings">Open Settings</RouterLink>
      </Button>
    </template>
  </EmptyState>
  <div v-else ref="root" class="grid scroll-mt-6 gap-4">
    <StockToolbar
      v-model:type="type"
      v-model:search="search"
      v-model:orientation="orientation"
      :types="types"
      :source-label="sourceLabel"
    />
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <div v-if="loading && tiles.length === 0" :class="GRID">
      <Skeleton v-for="index in SKELETONS" :key="index" class="aspect-square rounded-lg" />
    </div>
    <EmptyState
      v-else-if="tiles.length === 0 && !error"
      :icon="Search"
      title="Nothing found"
      description="Try other words (Russian works too)."
    />
    <div v-else :class="[GRID, { 'opacity-60': loading && paging === 'pages' }]">
      <StockTile
        v-for="tile in tiles"
        :key="tile.key"
        :tile="tile"
        :selectable="selectable"
        @preview="emit('preview', $event)"
        @trim="emit('trim', $event)"
        @add="emit('add', $event)"
        @toggle="emit('toggle', $event)"
      />
    </div>
    <ListPaging
      v-if="tiles.length > 0"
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
      class="sticky bottom-0 justify-self-end shadow-md"
      @click="toLatest"
    >
      <ArrowUp /> Back to page 1
    </Button>
  </div>
</template>
