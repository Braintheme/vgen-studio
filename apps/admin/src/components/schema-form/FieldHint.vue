<script setup lang="ts">
import { Info } from '@lucide/vue';
import { ref } from 'vue';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

defineProps<{
  hint: string;
}>();

/** Opens on hover (pointer) and toggles on click / tap (touch has no hover). */
const open = ref(false);
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <button
        type="button"
        class="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="What this setting does"
        @mouseenter="open = true"
        @mouseleave="open = false"
      >
        <Info class="size-3.5" />
      </button>
    </PopoverTrigger>
    <PopoverContent side="top" class="w-64 p-3 text-xs leading-relaxed" @open-auto-focus.prevent>
      {{ hint }}
    </PopoverContent>
  </Popover>
</template>
