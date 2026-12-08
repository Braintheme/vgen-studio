<script setup lang="ts">
import type { FilmstripDto } from '@vgen/shared';
import { computed, ref, useTemplateRef } from 'vue';
import { Slider } from '@/components/ui/slider';
import { shiftRange } from '@/lib/video-range';

/**
 * A two-handle range over a strip of video frames; the area outside the range is dimmed. The
 * handles change the ends; dragging the selected part between them moves the whole range (its
 * length stays), as in a video editor.
 */
const props = defineProps<{
  filmstrip: FilmstripDto | null;
  durationSec: number;
  /** Current playback position, seconds (a thin marker), or null. */
  playheadSec: number | null;
  disabled?: boolean;
}>();

const range = defineModel<[number, number]>({ required: true });

const percent = (seconds: number): string =>
  `${((100 * seconds) / Math.max(0.001, props.durationSec)).toFixed(3)}%`;

/** Steps of the handles and of a moved range, seconds. */
const STEP = 0.1;

const root = useTemplateRef<HTMLElement>('root');
/** While the selected part is dragged: where the pointer went down and the range then. */
const drag = ref<{ readonly pointerId: number; readonly x: number; readonly from: [number, number] } | null>(
  null,
);

const startMove = (event: PointerEvent): void => {
  if (props.disabled || event.button !== 0) return;
  // The slider underneath would jump its nearest handle to the pointer: keep the event here.
  event.preventDefault();
  event.stopPropagation();
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag.value = { pointerId: event.pointerId, x: event.clientX, from: [range.value[0], range.value[1]] };
};
const move = (event: PointerEvent): void => {
  const state = drag.value;
  const width = root.value?.getBoundingClientRect().width ?? 0;
  if (!state || state.pointerId !== event.pointerId || width <= 0) return;
  // The button went up without a pointerup reaching us: the drag is over.
  if (event.buttons === 0) {
    drag.value = null;
    return;
  }
  const deltaSec = ((event.clientX - state.x) / width) * props.durationSec;
  const next = shiftRange(state.from, deltaSec, props.durationSec, STEP);
  if (next[0] !== range.value[0] || next[1] !== range.value[1]) range.value = next;
};
const endMove = (event: PointerEvent): void => {
  if (drag.value?.pointerId === event.pointerId) drag.value = null;
};

const strip = computed(() =>
  props.filmstrip ? { backgroundImage: `url("${props.filmstrip.url}")`, backgroundSize: '100% 100%' } : {},
);
</script>

<template>
  <div ref="root" class="relative h-14 overflow-hidden rounded-md bg-muted" :style="strip">
    <div class="absolute inset-y-0 left-0 bg-background/70" :style="{ width: percent(range[0]) }" />
    <div class="absolute inset-y-0 right-0 bg-background/70" :style="{ left: percent(range[1]) }" />
    <div
      class="pointer-events-none absolute inset-y-0 border-y-2 border-primary"
      :style="{ left: percent(range[0]), width: `calc(${percent(range[1])} - ${percent(range[0])})` }"
    />
    <div
      v-if="playheadSec !== null"
      class="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow"
      :style="{ left: percent(playheadSec) }"
    />
    <Slider
      class="absolute inset-0 h-full [&_[data-slot=slider-range]]:bg-transparent [&_[data-slot=slider-thumb]]:h-14 [&_[data-slot=slider-thumb]]:w-2.5 [&_[data-slot=slider-thumb]]:rounded-sm [&_[data-slot=slider-track]]:bg-transparent"
      :model-value="range"
      :min="0"
      :max="durationSec"
      :step="STEP"
      :disabled="disabled"
      @update:model-value="(next) => next && next.length === 2 && (range = [next[0] ?? 0, next[1] ?? 0])"
    />
    <!-- The selected part between the handles (clear of each handle, also at the ends where the handles sit inside the strip). -->
    <div
      class="absolute inset-y-0 z-10 touch-none"
      :class="disabled ? 'pointer-events-none' : drag ? 'cursor-grabbing' : 'cursor-grab'"
      :style="{
        left: `calc(${percent(range[0])} + 11px)`,
        width: `max(0px, calc(${percent(range[1])} - ${percent(range[0])} - 22px))`,
      }"
      title="Drag to move the fragment"
      @pointerdown="startMove"
      @pointermove="move"
      @pointerup="endMove"
      @pointercancel="endMove"
      @lostpointercapture="endMove"
    />
  </div>
</template>
