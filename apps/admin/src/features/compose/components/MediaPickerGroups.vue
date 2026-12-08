<script setup lang="ts">
import { ArrowLeft, Folder, ListPlus } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import type { MediaPickerGroup } from '@/features/compose/types';

/**
 * Media groups above the library: a click opens a group (pick single files from it); in a list
 * slot the "add all" button next to it selects the whole group.
 */
defineProps<{
  groups: readonly MediaPickerGroup[];
  /** The group whose files are shown, or `null`: all files. */
  active: MediaPickerGroup | null;
  /** Whether a whole group can be added (list slots). */
  canAddAll: boolean;
  note: string | null;
}>();

const emit = defineEmits<{
  open: [groupId: string | null];
  addAll: [groupId: string];
}>();
</script>

<template>
  <div class="mb-5 grid gap-2">
    <span class="text-sm font-medium">Groups</span>
    <div class="flex flex-wrap gap-2">
      <div
        v-for="group in groups"
        :key="group.id"
        class="flex items-stretch overflow-hidden rounded-md border text-sm"
        :class="active?.id === group.id ? 'border-primary ring-1 ring-primary' : ''"
      >
        <button
          type="button"
          class="flex items-center gap-2 p-1.5 pr-3 text-left hover:bg-accent"
          :aria-pressed="active?.id === group.id"
          :title="`Open “${group.name}” to pick files from it`"
          @click="emit('open', active?.id === group.id ? null : group.id)"
        >
          <img v-if="group.previewUrl" :src="group.previewUrl" alt="" class="size-9 rounded object-cover" />
          <span v-else class="grid size-9 place-items-center rounded bg-muted"
            ><Folder class="size-4"
          /></span>
          <span class="font-medium">{{ group.name }}</span>
          <span class="tabular-nums text-muted-foreground">{{ group.count }}</span>
        </button>
        <button
          v-if="canAddAll"
          type="button"
          class="grid place-items-center border-l px-2.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          :title="`Select all files of “${group.name}”`"
          :aria-label="`Select all files of ${group.name}`"
          @click="emit('addAll', group.id)"
        >
          <ListPlus class="size-4" />
        </button>
      </div>
    </div>
    <p v-if="note" class="text-xs text-amber-600 dark:text-amber-400">{{ note }}</p>
    <div v-if="active" class="mt-2 flex items-center gap-2">
      <Button variant="ghost" size="sm" class="-ml-2" @click="emit('open', null)">
        <ArrowLeft /> All files
      </Button>
      <span class="text-sm text-muted-foreground">/</span>
      <span class="text-sm font-medium">{{ active.name }}</span>
    </div>
    <span v-else class="mt-2 text-sm font-medium">All files</span>
  </div>
</template>
