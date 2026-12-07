<script setup lang="ts">
import { Check, Expand, Film, Loader2, Plus, Scissors } from '@lucide/vue';
import { ref } from 'vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { StockTileView } from '@/lib/ui-types';
import StockVideoScrub from './StockVideoScrub.vue';

/**
 * One stock result. A click opens the preview; "Add to library" imports the whole file; a
 * video plays and scrubs on hover, and the scissors open the preview to pick a part of it. In
 * the media dialog a file in the library can be selected (the round check).
 */
defineProps<{
  tile: StockTileView;
  /** The media dialog: files in the library can be selected. */
  selectable: boolean;
}>();

const emit = defineEmits<{
  preview: [tile: StockTileView];
  trim: [tile: StockTileView];
  add: [tile: StockTileView];
  toggle: [tile: StockTileView];
}>();

/** The hover clip is mounted only while hovered. */
const hovered = ref(false);
</script>

<template>
  <div
    class="group relative overflow-hidden rounded-lg border bg-card transition-shadow hover:shadow-md"
    :class="tile.selected ? 'ring-2 ring-primary' : ''"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
  >
    <div class="relative aspect-square bg-muted">
      <button
        type="button"
        class="block size-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        :aria-label="`Preview ${tile.type} by ${tile.author}: ${tile.tags}`"
        @click="emit('preview', tile)"
      >
        <img :src="tile.thumbUrl" :alt="tile.tags" loading="lazy" class="size-full object-cover" />
      </button>
      <StockVideoScrub
        v-if="tile.type === 'video' && hovered"
        :src="tile.previewUrl"
        :duration-sec="tile.durationSec"
        @click="emit('preview', tile)"
      />
      <button
        v-if="selectable && tile.assetId"
        type="button"
        class="absolute top-2 left-2 flex size-5 items-center justify-center rounded-full border-2 border-white shadow"
        :class="
          tile.selected
            ? 'bg-primary text-primary-foreground'
            : 'bg-black/30 opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
        "
        :aria-pressed="tile.selected"
        :aria-label="tile.selected ? 'Unselect' : 'Select'"
        @click="emit('toggle', tile)"
      >
        <Check v-if="tile.selected" class="size-3" />
      </button>
      <Badge v-if="tile.assetId" class="pointer-events-none absolute top-2 right-2">In library</Badge>
      <Button
        variant="secondary"
        size="icon"
        class="absolute top-2 right-2 size-7 opacity-0 shadow group-hover:opacity-100 focus-visible:opacity-100"
        :class="tile.assetId ? 'top-9' : ''"
        aria-label="Open the preview"
        title="Preview"
        @click="emit('preview', tile)"
      >
        <Expand class="size-3.5" />
      </Button>
      <Badge
        v-if="tile.durationLabel && !hovered"
        variant="secondary"
        class="pointer-events-none absolute right-2 bottom-2 gap-1"
      >
        <Film class="size-3" /> {{ tile.durationLabel }}
      </Badge>
      <div v-if="tile.importing" class="absolute inset-0 flex items-center justify-center bg-background/60">
        <Loader2 class="size-6 animate-spin" />
      </div>
    </div>
    <div class="flex items-center gap-1 p-2">
      <div class="grid min-w-0 flex-1 gap-0.5 text-[11px] text-muted-foreground">
        <span class="truncate" :title="tile.tags">{{ tile.tags }}</span>
        <span class="truncate">
          {{ tile.sizeLabel }} ·
          <a
            :href="tile.pageUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="underline underline-offset-2"
            >{{ tile.author }}</a
          >
        </span>
      </div>
      <Button
        v-if="tile.type === 'video'"
        variant="ghost"
        size="icon"
        class="size-7 shrink-0"
        aria-label="Add a part of the video"
        title="Add a part of the video"
        :disabled="tile.importing"
        @click="emit('trim', tile)"
      >
        <Scissors class="size-3.5" />
      </Button>
      <Button
        :variant="tile.assetId ? 'ghost' : 'outline'"
        size="icon"
        class="size-7 shrink-0"
        :aria-label="tile.assetId ? 'In the library' : 'Add to library'"
        :title="tile.assetId ? 'In the library' : 'Add to library'"
        :disabled="tile.importing || tile.assetId !== null"
        @click="emit('add', tile)"
      >
        <Check v-if="tile.assetId" class="size-3.5" />
        <Plus v-else class="size-3.5" />
      </Button>
    </div>
  </div>
</template>
