<script setup lang="ts">
import { Check, Film, Loader2 } from '@lucide/vue';
import { ref } from 'vue';
import { Badge } from '@/components/ui/badge';
import type { PixabayTileView } from '@/lib/ui-types';

/** One Pixabay result: its preview (a video plays on hover), size, author; a click picks or imports it. */
defineProps<{
  tile: PixabayTileView;
}>();

const emit = defineEmits<{
  activate: [tile: PixabayTileView];
}>();

/** The hover clip is mounted only while hovered: nothing is downloaded for the rest of the grid. */
const hovered = ref(false);
</script>

<template>
  <div
    class="group relative overflow-hidden rounded-lg border bg-card transition-shadow hover:shadow-md"
    :class="tile.selected ? 'ring-2 ring-primary' : ''"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
  >
    <button
      type="button"
      class="block w-full text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      :aria-pressed="tile.selected"
      :disabled="tile.importing"
      :aria-label="`${tile.imported ? 'Pick' : 'Import'} ${tile.type} by ${tile.author}: ${tile.tags}`"
      @click="emit('activate', tile)"
    >
      <div class="relative aspect-square bg-muted">
        <img :src="tile.thumbUrl" :alt="tile.tags" loading="lazy" class="size-full object-cover" />
        <video
          v-if="tile.previewUrl && hovered"
          :src="tile.previewUrl"
          class="absolute inset-0 size-full object-cover"
          muted
          autoplay
          loop
          playsinline
        />
        <span
          class="absolute top-2 left-2 flex size-5 items-center justify-center rounded-full border-2 border-white shadow"
          :class="
            tile.selected
              ? 'bg-primary text-primary-foreground'
              : 'bg-black/30 opacity-0 group-hover:opacity-100'
          "
        >
          <Check v-if="tile.selected" class="size-3" />
        </span>
        <div v-if="tile.importing" class="absolute inset-0 flex items-center justify-center bg-background/60">
          <Loader2 class="size-6 animate-spin" />
        </div>
        <Badge v-if="tile.durationLabel" variant="secondary" class="absolute right-2 bottom-2 gap-1">
          <Film class="size-3" /> {{ tile.durationLabel }}
        </Badge>
        <Badge v-if="tile.imported" class="absolute top-2 right-2">In library</Badge>
      </div>
    </button>
    <div class="grid gap-0.5 p-2 text-[11px] text-muted-foreground">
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
  </div>
</template>
