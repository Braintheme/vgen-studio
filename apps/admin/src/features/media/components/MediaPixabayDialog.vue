<script setup lang="ts">
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** A large dialog around the Pixabay search (the content comes from the screen). */
const open = defineModel<boolean>('open', { required: true });

defineSlots<{ default: () => unknown }>();
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
      <DialogHeader class="border-b px-6 py-6 pr-12">
        <DialogTitle>Import from Pixabay</DialogTitle>
        <DialogDescription>
          Click a photo or video to add it to the library; it keeps its author and Pixabay page.
        </DialogDescription>
      </DialogHeader>
      <div class="min-h-0 flex-1 overflow-y-auto p-6">
        <slot />
      </div>
    </DialogContent>
  </Dialog>
</template>
