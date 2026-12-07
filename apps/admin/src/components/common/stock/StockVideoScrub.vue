<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { ref, useTemplateRef, watch } from 'vue';
import { scrubTime } from '@/lib/stock';

/**
 * A video tile's hover clip: plays muted in a loop; the bar along the bottom scrubs it (move
 * the pointer along the bar, or scroll sideways anywhere on the clip). Mounted only while the
 * tile is hovered, so the rest of the grid downloads nothing.
 */
const props = defineProps<{
  src: string;
  /** From the search, until the clip's own length is known. */
  durationSec: number | null;
}>();

const video = useTemplateRef<HTMLVideoElement>('video');
const duration = ref(props.durationSec ?? 0);
const progress = ref(0);
const scrubbing = ref(false);
const loading = ref(true);

const length = (): number =>
  video.value && Number.isFinite(video.value.duration) ? video.value.duration : duration.value;

const seekTo = (seconds: number): void => {
  const element = video.value;
  if (!element || length() <= 0) return;
  element.currentTime = Math.max(0, Math.min(seconds, length() - 0.05));
  progress.value = element.currentTime / length();
};

const onBarMove = (event: PointerEvent): void => {
  const bar = event.currentTarget as HTMLElement;
  const box = bar.getBoundingClientRect();
  scrubbing.value = true;
  video.value?.pause();
  seekTo(scrubTime((event.clientX - box.left) / box.width, length()));
};

const onBarLeave = (): void => {
  scrubbing.value = false;
  void video.value?.play().catch(() => undefined);
};

/** Sideways scrolling (trackpad) scrubs; vertical scrolling keeps scrolling the list. */
const onWheel = (event: WheelEvent): void => {
  if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
  event.preventDefault();
  video.value?.pause();
  scrubbing.value = true;
  seekTo((video.value?.currentTime ?? 0) + (event.deltaX / 400) * length());
};

useRafFn(() => {
  const element = video.value;
  if (element && !scrubbing.value && length() > 0) progress.value = element.currentTime / length();
});

watch(
  () => props.src,
  () => {
    loading.value = true;
    progress.value = 0;
  },
);
</script>

<template>
  <div class="absolute inset-0" @wheel="onWheel">
    <video
      ref="video"
      :src="src"
      class="size-full object-cover"
      muted
      autoplay
      loop
      playsinline
      preload="auto"
      @loadedmetadata="duration = video?.duration ?? duration"
      @canplay="loading = false"
    />
    <div
      class="absolute inset-x-0 bottom-0 flex h-7 cursor-ew-resize items-end px-2 pb-2"
      role="slider"
      aria-label="Scrub the video"
      :aria-valuemin="0"
      :aria-valuemax="Math.round(duration)"
      :aria-valuenow="Math.round(progress * duration)"
      @pointermove="onBarMove"
      @pointerleave="onBarLeave"
      @click.stop
    >
      <div class="relative h-1 w-full overflow-hidden rounded-full bg-white/40">
        <div
          class="absolute inset-y-0 left-0 bg-white"
          :style="{ width: `${(progress * 100).toFixed(2)}%` }"
        />
      </div>
    </div>
    <div
      v-if="loading"
      class="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 animate-pulse rounded-full bg-white/70"
    />
  </div>
</template>
