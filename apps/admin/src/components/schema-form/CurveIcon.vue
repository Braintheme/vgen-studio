<script setup lang="ts">
import { computed } from 'vue';
import type { CurvePoints } from '@/components/schema-form/option-icons';

const props = defineProps<{
  points: CurvePoints;
}>();

/** Room above and below the unit box for curves that overshoot (presets stay within ±0.15). */
const VIEW_BOX = '-0.08 -0.3 1.16 1.6';

/** SVG y grows downwards: progress 1 is the top of the box. */
const path = computed(() => {
  const [x1, y1, x2, y2] = props.points;
  return `M 0 1 C ${x1} ${1 - y1} ${x2} ${1 - y2} 1 0`;
});
</script>

<template>
  <svg :viewBox="VIEW_BOX" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <rect
      x="0"
      y="0"
      width="1"
      height="1"
      stroke="currentColor"
      stroke-opacity="0.25"
      stroke-width="1"
      vector-effect="non-scaling-stroke"
    />
    <path
      :d="path"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      vector-effect="non-scaling-stroke"
    />
  </svg>
</template>
