<script setup lang="ts">
import { Pause, Play } from '@lucide/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';
import FilmstripRange from '@/components/common/FilmstripRange.vue';
import { Button } from '@/components/ui/button';
import { formatTimecode } from '@/lib/format';
import { clampFragment, initialFragment, type FragmentRange } from '@/lib/stock';

/**
 * A stock video in the preview dialog. With `trimming` a range under the player picks the part
 * to import: playback then loops inside it, and moving a handle shows its frame.
 */
const props = defineProps<{
  src: string;
  poster: string;
  /** From the search, until the video's own length is known. */
  durationSec: number;
  trimming: boolean;
}>();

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
  range.value = clampFragment([range.value[0], Math.min(range.value[1], length)], range.value, length);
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
  const clamped = clampFragment(next, previous, duration.value);
  range.value = clamped;
  video.value?.pause();
  seek(clamped[0] !== previous[0] ? clamped[0] : clamped[1]);
};

const length = computed(() => Math.max(0.1, duration.value));

watch(
  () => props.src,
  () => {
    duration.value = props.durationSec;
    current.value = 0;
    range.value = initialFragment(props.durationSec);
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
        :poster="poster"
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
    <FilmstripRange
      v-if="trimming"
      :model-value="[range[0], range[1]]"
      :filmstrip="null"
      :duration-sec="length"
      :playhead-sec="current"
      @update:model-value="update"
    />
  </div>
</template>
