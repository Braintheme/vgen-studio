<script setup lang="ts">
import type { PixabayMediaType } from '@vgen/shared';
import { ChevronLeft, ChevronRight, KeyRound, Search } from '@lucide/vue';
import EmptyState from '@/components/common/EmptyState.vue';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ROUTE_PATHS } from '@/lib/routes';
import type { PixabayTileView } from '@/lib/ui-types';
import PixabayTile from './PixabayTile.vue';

type Orientation = 'all' | 'horizontal' | 'vertical';

/** Pixabay search: type, query, shape (photos), a grid of results and pages. */
defineProps<{
  /** Null while the settings load; false: a link to Settings instead of the search. */
  configured: boolean | null;
  types: readonly PixabayMediaType[];
  tiles: readonly PixabayTileView[];
  loading: boolean;
  error: string | null;
  total: number;
  pageCount: number;
}>();

const emit = defineEmits<{
  activate: [tile: PixabayTileView];
}>();

const type = defineModel<PixabayMediaType>('type', { required: true });
const search = defineModel<string>('search', { required: true });
const orientation = defineModel<Orientation>('orientation', { required: true });
const page = defineModel<number>('page', { required: true });

const TYPE_LABELS: Readonly<Record<PixabayMediaType, string>> = { photo: 'Photos', video: 'Videos' };
const ORIENTATIONS: readonly { readonly value: Orientation; readonly label: string }[] = [
  { value: 'all', label: 'Any shape' },
  { value: 'vertical', label: 'Vertical' },
  { value: 'horizontal', label: 'Horizontal' },
];
const SKELETONS = 12;

const setType = (raw: unknown): void => {
  if (raw === 'photo' || raw === 'video') type.value = raw;
};
const setOrientation = (raw: unknown): void => {
  const option = ORIENTATIONS.find((candidate) => candidate.value === raw);
  if (option) orientation.value = option.value;
};
</script>

<template>
  <div v-if="configured === null" class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
    <Skeleton v-for="index in SKELETONS" :key="index" class="aspect-square rounded-lg" />
  </div>
  <EmptyState
    v-else-if="!configured"
    :icon="KeyRound"
    title="Pixabay is not set up"
    description="Add a free Pixabay API key in Settings to search stock photos and videos."
  >
    <template #actions>
      <Button as-child variant="outline">
        <RouterLink :to="ROUTE_PATHS.settings">Open Settings</RouterLink>
      </Button>
    </template>
  </EmptyState>
  <div v-else class="grid gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <Select v-if="types.length > 1" :model-value="type" @update:model-value="setType">
        <SelectTrigger class="w-32" aria-label="File type">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="option in types" :key="option" :value="option">{{
            TYPE_LABELS[option]
          }}</SelectItem>
        </SelectContent>
      </Select>
      <Select v-if="type === 'photo'" :model-value="orientation" @update:model-value="setOrientation">
        <SelectTrigger class="w-36" aria-label="Shape">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="option in ORIENTATIONS" :key="option.value" :value="option.value">
            {{ option.label }}
          </SelectItem>
        </SelectContent>
      </Select>
      <div class="relative min-w-48 flex-1">
        <Search class="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          v-model="search"
          class="pl-8"
          :placeholder="`Search ${TYPE_LABELS[type].toLowerCase()} on Pixabay`"
        />
      </div>
    </div>
    <p v-if="error" class="text-sm text-destructive">{{ error }}</p>
    <div v-if="loading && tiles.length === 0" class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      <Skeleton v-for="index in SKELETONS" :key="index" class="aspect-square rounded-lg" />
    </div>
    <EmptyState
      v-else-if="tiles.length === 0 && !error"
      :icon="Search"
      title="Nothing found"
      description="Try other words (Russian works too)."
    />
    <div
      v-else
      class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6"
      :class="{ 'opacity-60': loading }"
    >
      <PixabayTile v-for="tile in tiles" :key="tile.key" :tile="tile" @activate="emit('activate', $event)" />
    </div>
    <div
      v-if="tiles.length > 0"
      class="flex items-center justify-between gap-2 text-sm text-muted-foreground"
    >
      <span>{{ total }} found · photos and videos by Pixabay authors, free to use</span>
      <div class="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous page"
          :disabled="page <= 1"
          @click="page -= 1"
        >
          <ChevronLeft />
        </Button>
        <span class="tabular-nums">{{ page }} / {{ pageCount }}</span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next page"
          :disabled="page >= pageCount"
          @click="page += 1"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  </div>
</template>
