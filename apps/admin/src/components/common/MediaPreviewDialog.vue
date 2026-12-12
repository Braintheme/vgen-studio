<script setup lang="ts">
import { onKeyStroke } from '@vueuse/core';
import { Check, ChevronLeft, ChevronRight, ExternalLink, Plus, Scissors } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import VideoTrimPlayer from '@/components/common/VideoTrimPlayer.vue';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fragmentLabel, type FragmentRange } from '@/lib/stock';
import type { MediaPreviewView } from '@/lib/ui-types';
import {
  clampVideoRange,
  initialVideoRange,
  isNearRange,
  type SlotTrim,
  type VideoRangeValue,
} from '@/lib/video-range';

/**
 * A library file opened large: the photo, or the video with a player. Previous / next (also
 * ← / →) walk the files on screen. With `trim` (a video slot's dialog) a part of the video can be
 * chosen: it becomes the slot's fragment when the file is added.
 */
const props = defineProps<{
  item: MediaPreviewView | null;
  canPrevious: boolean;
  canNext: boolean;
  /** The slot's fragment rules, or null: no part to choose (photos, the Media page). */
  trim: SlotTrim | null;
  /** The part chosen for this file before, if any. */
  fragment: VideoRangeValue | null;
  /** The slot takes one file: the main button adds it at once. */
  single: boolean;
  /** No room left in the slot (unselected files cannot be selected). */
  full: boolean;
}>();

const emit = defineEmits<{
  close: [];
  step: [delta: -1 | 1];
  /** Selects (or unselects) the file, with its part (null: the whole video / a photo). */
  select: [id: string, fragment: VideoRangeValue | null];
  /** Adds the file to the slot and closes (a slot of one file). */
  add: [id: string, fragment: VideoRangeValue | null];
}>();

type Mode = 'whole' | 'fragment';

const limitsOf = (durationSec: number) => ({
  durationSec,
  minSec: props.trim?.minSec ?? 0,
  maxSec: props.trim?.maxSec ?? Infinity,
});
const toPair = (value: VideoRangeValue): FragmentRange => [value.startSec, value.endSec];
const toValue = (range: FragmentRange): VideoRangeValue => ({ startSec: range[0], endSec: range[1] });

/** The part a file starts with: the one chosen before, else the slot's default fragment. */
const initial = (durationSec: number): FragmentRange =>
  toPair(
    props.fragment
      ? clampVideoRange(props.fragment, limitsOf(durationSec))
      : initialVideoRange(limitsOf(durationSec), props.trim?.preferredSec ?? durationSec),
  );
/** Keeps a changed part within the video and the slot's limits (the moved handle wins). */
const clamp = (next: FragmentRange, previous: FragmentRange, durationSec: number): FragmentRange =>
  toPair(clampVideoRange(toValue(next), limitsOf(durationSec), toValue(previous)));

const mode = ref<Mode>('whole');
const range = ref<FragmentRange>([0, 0]);
const canTrim = computed(() => props.item?.kind === 'video' && props.trim !== null);
const trimming = computed(() => canTrim.value && mode.value === 'fragment');

watch(
  () => props.item?.id,
  () => {
    range.value = initial(props.item?.durationSec ?? 0);
    mode.value = props.fragment ? 'fragment' : 'whole';
  },
  { immediate: true },
);

const open = computed({
  get: () => props.item !== null,
  set: (value: boolean) => {
    if (!value) emit('close');
  },
});

const chosen = (): VideoRangeValue | null => (trimming.value ? toValue(range.value) : null);
/** The same part, allowing for the clamp to the proxy's length (a few hundredths of a second). */
const samePart = (a: VideoRangeValue | null, b: VideoRangeValue | null): boolean =>
  a === null || b === null ? a === b : isNearRange(a, b);

/** The main button: add at once (one file), or select / unselect. */
const action = computed(() => {
  const item = props.item;
  if (!item) return { label: '', disabled: true, selected: false };
  if (item.disabledReason) return { label: 'Select', disabled: true, selected: false };
  if (props.single) return { label: 'Add to slot', disabled: false, selected: false };
  // A selected file whose part changed: "Select" again updates the part.
  const partChanged = item.selected && canTrim.value && !samePart(chosen(), props.fragment);
  if (item.selected && !partChanged) return { label: 'Selected', disabled: false, selected: true };
  return {
    label: partChanged ? 'Update part' : 'Select',
    disabled: !item.selected && props.full,
    selected: false,
  };
});

const press = (): void => {
  const item = props.item;
  if (!item) return;
  if (props.single) emit('add', item.id, chosen());
  else emit('select', item.id, chosen());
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
        <DialogTitle class="truncate">{{ item?.name || 'Preview' }}</DialogTitle>
        <DialogDescription v-if="item">
          {{ item.kind === 'video' ? 'Video' : 'Photo' }}
          <template v-if="item.dimensionsLabel"> · {{ item.dimensionsLabel }}</template>
          <template v-if="item.durationLabel"> · {{ item.durationLabel }}</template> · {{ item.sizeLabel }} ·
          {{ item.dateLabel }} ·
          <a
            :href="item.originalUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="underline underline-offset-2"
            >Original<ExternalLink class="ml-0.5 inline size-3"
          /></a>
        </DialogDescription>
      </DialogHeader>
      <div v-if="item" class="relative min-h-0 flex-1">
        <img
          v-if="item.kind === 'image' && item.imageUrl"
          :key="item.id"
          :src="item.imageUrl"
          :alt="item.name"
          class="mx-auto max-h-[65vh] w-auto rounded-md object-contain"
        />
        <VideoTrimPlayer
          v-else-if="item.videoUrl"
          v-model:range="range"
          :src="item.videoUrl"
          :poster="item.posterUrl"
          :duration-sec="item.durationSec"
          :trimming="trimming"
          :filmstrip="item.filmstrip"
          :clamp="clamp"
          :initial="initial"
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
      <DialogFooter v-if="item" class="items-center gap-2 sm:justify-between">
        <div v-if="canTrim" class="flex items-center gap-1 rounded-md border p-0.5" role="group">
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
        <span v-else class="text-xs text-muted-foreground">{{ item.disabledReason }}</span>
        <Button
          :variant="action.selected ? 'secondary' : 'default'"
          :disabled="action.disabled"
          :title="item.disabledReason"
          @click="press"
        >
          <Check v-if="action.selected" />
          <Plus v-else />
          {{ action.label }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
