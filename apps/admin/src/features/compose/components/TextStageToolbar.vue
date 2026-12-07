<script setup lang="ts">
import { Plus, Redo2, TriangleAlert, Undo2 } from '@lucide/vue';
import { Button } from '@/components/ui/button';

/** The on-frame editor's buttons (add a block, undo, redo) and its "past the edge" warning. */
defineProps<{
  canAddBlock: boolean;
  canUndo: boolean;
  canRedo: boolean;
  overflow: boolean;
}>();

const emit = defineEmits<{
  addBlock: [];
  undo: [];
  redo: [];
}>();
</script>

<template>
  <div class="pointer-events-auto absolute top-2 right-2 flex gap-1">
    <Button
      size="icon-sm"
      variant="secondary"
      :disabled="!canAddBlock"
      title="Add a text block to this scene"
      aria-label="Add text"
      @click="emit('addBlock')"
    >
      <Plus />
    </Button>
    <Button
      size="icon-sm"
      variant="secondary"
      :disabled="!canUndo"
      title="Undo (⌘Z)"
      aria-label="Undo"
      @click="emit('undo')"
    >
      <Undo2 />
    </Button>
    <Button
      size="icon-sm"
      variant="secondary"
      :disabled="!canRedo"
      title="Redo (⇧⌘Z)"
      aria-label="Redo"
      @click="emit('redo')"
    >
      <Redo2 />
    </Button>
  </div>
  <p
    v-if="overflow"
    class="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-destructive px-2 py-1 text-xs text-white"
  >
    <TriangleAlert class="size-3.5" /> Text goes past the edge
  </p>
</template>
