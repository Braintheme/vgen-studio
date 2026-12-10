<script setup lang="ts">
import ResettableSlider from '@/components/common/ResettableSlider.vue';

/** A labelled slider of the text inspector, its value shown on the right. */
const props = defineProps<{
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  /** Digits after the point in the shown value. */
  decimals?: number;
}>();

const model = defineModel<number>({ required: true });

const shown = (value: number): string =>
  `${value.toFixed(props.decimals ?? 0)}${props.unit ? ` ${props.unit}` : ''}`;
</script>

<template>
  <div class="grid grid-cols-1 gap-2">
    <div class="flex items-center justify-between text-sm">
      <span>{{ label }}</span>
      <span class="text-xs tabular-nums text-muted-foreground">{{ shown(model) }}</span>
    </div>
    <ResettableSlider v-model="model" :min="min" :max="max" :step="step ?? 1" :aria-label="label" />
  </div>
</template>
