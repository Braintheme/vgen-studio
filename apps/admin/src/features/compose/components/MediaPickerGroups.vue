<script setup lang="ts">
import type { MediaPickerGroup } from '@/features/compose/types';

/** Media groups above the library (list slots): one click selects a whole group. */
defineProps<{
  groups: readonly MediaPickerGroup[];
  note: string | null;
}>();

const emit = defineEmits<{
  select: [groupId: string];
}>();
</script>

<template>
  <div class="mb-5 grid gap-2">
    <span class="text-sm font-medium">Groups</span>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="group in groups"
        :key="group.id"
        type="button"
        class="flex items-center gap-2 rounded-md border p-1.5 pr-3 text-left text-sm hover:bg-accent"
        @click="emit('select', group.id)"
      >
        <img v-if="group.previewUrl" :src="group.previewUrl" alt="" class="size-9 rounded object-cover" />
        <span class="font-medium">{{ group.name }}</span>
        <span class="tabular-nums text-muted-foreground">{{ group.count }}</span>
      </button>
    </div>
    <p v-if="note" class="text-xs text-amber-600 dark:text-amber-400">{{ note }}</p>
    <span class="mt-2 text-sm font-medium">All files</span>
  </div>
</template>
