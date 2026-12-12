<script setup lang="ts">
import type { FilmstripDto } from '@vgen/shared';
import { Pause, Play } from '@lucide/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';
import FilmstripRange from '@/components/common/FilmstripRange.vue';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { formatTimecode } from '@/lib/format';
import { clampFragment, initialFragment, type FragmentRange } from '@/lib/stock';

/**
 * A video in a preview dialog (stock results, library files), with a seek bar under it. With
 * `trimming` a range under the player picks a part: playback then loops inside it, and moving a
 * handle shows its frame.
 */
const props = withDefaults(
  defineProps<{
    src: string;
    poster: string | null;
    /** Known in advance (search, library), until the video's own length is known. */
    durationSec: number;
    trimming: boolean;
    filmstrip?: FilmstripDto | null;
    /** Keeps a changed range valid (default: a stock part, at least the minimum long). */
    clamp?: (next: FragmentRange, previous: FragmentRange, durationSec: number) => FragmentRange;
    /** The range a new video starts with (default: the first few seconds). */
    initial?: (durationSec: number) => FragmentRange;
  }>(),
  { filmstrip: null, clamp: clampFragment, initial: initialFragment },
);

const range = defineModel<FragmentRange>('range', { required: true });

const video = useTemplateRef<HTMLVideoElement>('video');
const duration = ref(props.durationSec);
const current = ref(0);
const playing = ref(false);

const seek = (seconds: number): void => {
  if (video.value) video.value.currentTime = seconds;
  current.value = seconds;
};

const onMeta = (): void => {
  const length = video.value?.duration;
  if (length === undefined || !Number.isFinite(length) || length <= 0) return;
  duration.value = length;
  // A range made before the length was known (none stored): start as a new video does.
  range.value =
    range.value[1] <= range.value[0]
      ? props.initial(length)
      : props.clamp([range.value[0], Math.min(range.value[1], length)], range.value, length);
};

const onTime = (): void => {
  const element = video.value;
  if (!element) return;
  current.value = element.currentTime;
  // The part plays in a loop.
  if (props.trimming && !element.paused && element.currentTime >= range.value[1]) seek(range.value[0]);
};

const toggle = (): void => {
  const element = video.value;
  if (!element) return;
  if (!element.paused) {
    element.pause();
    return;
  }
  if (
    props.trimming &&
    (element.currentTime < range.value[0] || element.currentTime >= range.value[1] - 0.05)
  ) {
    seek(range.value[0]);
  }
  void element.play();
};

const update = (next: [number, number]): void => {
  const previous = range.value;
  const clamped = props.clamp(next, previous, duration.value);
  range.value = clamped;
  video.value?.pause();
  seek(clamped[0] !== previous[0] ? clamped[0] : clamped[1]);
};

const length = computed(() => Math.max(0.1, duration.value));

/** The seek bar: jumps to the time under the pointer (playback goes on). */
const scrub = (value: number[] | undefined): void => {
  const seconds = value?.[0];
  if (seconds !== undefined) seek(Math.min(seconds, length.value));
};

watch(
  () => props.src,
  () => {
    duration.value = props.durationSec;
    current.value = 0;
    range.value = props.initial(props.durationSec);
  },
);
watch(
  () => props.trimming,
  (trimming) => {
    if (trimming) seek(range.value[0]);
  },
);
</script>

<template>
  <div class="grid gap-3">
    <div class="relative overflow-hidden rounded-md bg-black">
      <video
        ref="video"
        :key="src"
        :src="src"
        :poster="poster ?? undefined"
        class="mx-auto max-h-[55vh] w-full object-contain"
        preload="auto"
        playsinline
        muted
        autoplay
        :loop="!trimming"
        @loadedmetadata="onMeta"
        @timeupdate="onTime"
        @play="playing = true"
        @pause="playing = false"
        @click="toggle"
      />
      <Button
        variant="secondary"
        size="icon"
        class="absolute bottom-2 left-2 size-8"
        :aria-label="playing ? 'Pause' : 'Play'"
        @click="toggle"
      >
        <Pause v-if="playing" /><Play v-else />
      </Button>
      <span
        class="absolute right-2 bottom-2 rounded bg-black/60 px-1.5 py-0.5 text-xs text-white tabular-nums"
      >
        {{ formatTimecode(current) }} / {{ formatTimecode(duration) }}
      </span>
    </div>
    <Slider
      :model-value="[Math.min(current, length)]"
      :min="0"
      :max="length"
      :step="0.1"
      aria-label="Seek"
      @update:model-value="scrub"
    />
    <FilmstripRange
      v-if="trimming"
      :model-value="[range[0], range[1]]"
      :filmstrip="filmstrip"
      :duration-sec="length"
      :playhead-sec="current"
      @update:model-value="update"
    />
  </div>
</template>
