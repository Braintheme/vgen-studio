<script setup lang="ts">
import { safeZoneInsets } from '@vgen/shared';
import { computed } from 'vue';

/**
 * Bands over a preview frame where a social app's buttons and captions cover it (the same
 * insets templates lay their text out by). Fills its positioned parent; never takes clicks.
 */
const props = defineProps<{
  /** The frame's size in pixels (the composition's, not the preview's). */
  width: number;
  height: number;
}>();

const percent = (value: number, of: number): string => `${((value / of) * 100).toFixed(3)}%`;

const bands = computed(() => {
  const { width, height } = props;
  const inset = safeZoneInsets(width, height);
  const top = percent(inset.top, height);
  const bottom = percent(inset.bottom, height);
  return [
    { key: 'top', style: { left: 0, right: 0, top: 0, height: top } },
    { key: 'bottom', style: { left: 0, right: 0, bottom: 0, height: bottom } },
    { key: 'left', style: { left: 0, top, bottom, width: percent(inset.left, width) } },
    { key: 'right', style: { right: 0, top, bottom, width: percent(inset.right, width) } },
  ];
});
</script>

<template>
  <div class="pointer-events-none absolute inset-0" aria-hidden="true" data-safe-zones>
    <i v-for="band in bands" :key="band.key" class="absolute block bg-red-500/20" :style="band.style" />
  </div>
</template>
