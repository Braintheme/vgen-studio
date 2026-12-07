<script setup lang="ts">
import SafeZonesOverlay from '@/components/common/SafeZonesOverlay.vue';
import type { StageGuides } from '@/lib/text-stage';

/** What a drag on the frame snaps to: the safe zones and the guide lines it caught. */
defineProps<{
  /** The composition's size. */
  width: number;
  height: number;
  guides: StageGuides;
}>();
</script>

<template>
  <SafeZonesOverlay :width="width" :height="height" />
  <div
    v-if="guides.v !== null"
    class="absolute inset-y-0 w-px bg-fuchsia-500"
    :style="{ left: `${String((guides.v / width) * 100)}%` }"
  />
  <div
    v-if="guides.h !== null"
    class="absolute inset-x-0 h-px bg-fuchsia-500"
    :style="{ top: `${String((guides.h / height) * 100)}%` }"
  />
</template>
