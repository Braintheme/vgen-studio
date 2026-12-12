<script setup lang="ts">
import { onKeyStroke } from '@vueuse/core';
import { ChevronLeft, ChevronRight, ExternalLink, Loader2, Plus, Scissors } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fragmentLabel, initialFragment, type FragmentRange } from '@/lib/stock';
import type { StockTileView } from '@/lib/ui-types';
import VideoTrimPlayer from '@/components/common/VideoTrimPlayer.vue';

type Mode = 'whole' | 'fragment';

/**
 * A large look at a stock result before importing: the photo, or the video with an optional
 * part to import (the library then keeps only that part). Previous / next (also ← / →) walk
 * through the results.
 */
const props = defineProps<{
  tile: StockTileView | null;
  canPrevious: boolean;
  canNext: boolean;
  /** The service's name ("on Pixabay"). */
  sourceLabel: string;
  /** The media dialog: "Add" also selects the file, and a file in the library can be selected. */
  selectable: boolean;
}>();

const emit = defineEmits<{
  close: [];
  step: [delta: -1 | 1];
  add: [tile: StockTileView, fragment: { startSec: number; endSec: number } | null];
}>();

const mode = defineModel<Mode>('mode', { required: true });
const range = ref<FragmentRange>(initialFragment(props.tile?.durationSec ?? 0));
const trimming = computed(() => props.tile?.type === 'video' && mode.value === 'fragment');

watch(
  () => props.tile?.key,
  () => {
    range.value = initialFragment(props.tile?.durationSec ?? 0);
  },
);

const open = computed({
  get: () => props.tile !== null,
  set: (value: boolean) => {
    if (!value) emit('close');
  },
});

/** The main button: import (and select in the media dialog), or say the file is in. */
const action = computed(() => {
  const tile = props.tile;
  if (!tile) return { label: '', disabled: true };
  if (trimming.value)
    return {
      label: props.selectable ? 'Add part and select' : 'Add part to library',
      disabled: tile.importing,
    };
  if (tile.assetId) {
    return props.selectable
      ? { label: tile.selected ? 'Selected' : 'Select', disabled: tile.selected }
      : { label: 'In the library', disabled: true };
  }
  return { label: props.selectable ? 'Add and select' : 'Add to library', disabled: tile.importing };
});

const add = (): void => {
  if (!props.tile) return;
  emit('add', props.tile, trimming.value ? { startSec: range.value[0], endSec: range.value[1] } : null);
};

onKeyStroke(['ArrowLeft', 'ArrowRight'], (event) => {
  if (!open.value || (event.target instanceof HTMLElement && event.target.closest('[role="slider"]'))) return;
  if (event.key === 'ArrowLeft' && props.canPrevious) emit('step', -1);
  if (event.key === 'ArrowRight' && props.canNext) emit('step', 1);
});
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[95vh] flex-col gap-4 sm:max-w-4xl">
      <DialogHeader class="pr-8">
        <DialogTitle class="truncate">{{ tile?.tags || 'Preview' }}</DialogTitle>
        <DialogDescription v-if="tile">
          {{ tile.type === 'video' ? 'Video' : 'Photo' }} · {{ tile.sizeLabel }}
          <template v-if="tile.durationLabel"> · {{ tile.durationLabel }}</template> · by
          <a
            :href="tile.pageUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="underline underline-offset-2"
            >{{ tile.author }} on {{ sourceLabel }}<ExternalLink class="ml-0.5 inline size-3"
          /></a>
        </DialogDescription>
      </DialogHeader>
      <div v-if="tile" class="relative min-h-0 flex-1">
        <img
          v-if="tile.type === 'photo'"
          :key="tile.key"
          :src="tile.previewUrl"
          :alt="tile.tags"
          class="mx-auto max-h-[65vh] w-auto rounded-md object-contain"
        />
        <VideoTrimPlayer
          v-else
          v-model:range="range"
          :src="tile.previewUrl"
          :poster="tile.thumbUrl"
          :duration-sec="tile.durationSec ?? 0"
          :trimming="trimming"
        />
        <Button
          variant="secondary"
          size="icon"
          class="absolute top-1/2 left-2 -translate-y-1/2 shadow"
          aria-label="Previous"
          :disabled="!canPrevious"
          @click="emit('step', -1)"
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="secondary"
          size="icon"
          class="absolute top-1/2 right-2 -translate-y-1/2 shadow"
          aria-label="Next"
          :disabled="!canNext"
          @click="emit('step', 1)"
        >
          <ChevronRight />
        </Button>
      </div>
      <DialogFooter v-if="tile" class="items-center gap-2 sm:justify-between">
        <div
          v-if="tile.type === 'video'"
          class="flex items-center gap-1 rounded-md border p-0.5"
          role="group"
        >
          <Button
            size="sm"
            :variant="mode === 'whole' ? 'secondary' : 'ghost'"
            :aria-pressed="mode === 'whole'"
            @click="mode = 'whole'"
          >
            Whole video
          </Button>
          <Button
            size="sm"
            :variant="mode === 'fragment' ? 'secondary' : 'ghost'"
            :aria-pressed="mode === 'fragment'"
            @click="mode = 'fragment'"
          >
            <Scissors /> Part
          </Button>
          <span v-if="trimming" class="px-2 text-xs text-muted-foreground tabular-nums">{{
            fragmentLabel(range)
          }}</span>
        </div>
        <span v-else />
        <Button :disabled="action.disabled" @click="add">
          <Loader2 v-if="tile.importing" class="animate-spin" />
          <Plus v-else />
          {{ action.label }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
