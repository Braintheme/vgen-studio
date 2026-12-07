<script setup lang="ts" generic="T extends string">
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/** One choice of a few, as a segmented row (always has a value). */
defineProps<{
  options: readonly { readonly value: T; readonly label: string }[];
  /** Read by screen readers. */
  label: string;
}>();

const model = defineModel<T>({ required: true });
</script>

<template>
  <ToggleGroup
    type="single"
    variant="outline"
    class="w-full"
    :aria-label="label"
    :model-value="model"
    @update:model-value="(raw) => raw && (model = raw as T)"
  >
    <ToggleGroupItem
      v-for="option in options"
      :key="option.value"
      :value="option.value"
      class="flex-1 text-xs"
    >
      {{ option.label }}
    </ToggleGroupItem>
  </ToggleGroup>
</template>
