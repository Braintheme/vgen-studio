<script setup lang="ts">
/** A colour: quick swatches and the system picker for any other. */
defineProps<{
  label: string;
}>();

const model = defineModel<string>({ required: true });

const SWATCHES = ['#ffffff', '#17120f', '#ff7a45', '#ffd43b', '#ff4d8d', '#7c5cff', '#2fb7ff', '#22c55e'];
</script>

<template>
  <div class="grid grid-cols-1 gap-2">
    <span class="text-sm">{{ label }}</span>
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        v-for="color in SWATCHES"
        :key="color"
        type="button"
        class="size-6 rounded-full border shadow-xs"
        :class="
          model.toLowerCase() === color ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''
        "
        :style="{ background: color }"
        :aria-label="`${label}: ${color}`"
        @click="model = color"
      />
      <input
        type="color"
        class="h-6 w-9 cursor-pointer rounded border bg-transparent p-0"
        :value="model"
        :aria-label="`${label}: any colour`"
        @input="model = ($event.target as HTMLInputElement).value"
      />
    </div>
  </div>
</template>
