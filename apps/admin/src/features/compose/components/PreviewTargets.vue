<script setup lang="ts">
import { Pencil } from '@lucide/vue';
import type { EditTargetRef } from '@vgen/shared';
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { PreviewTargetView } from '@/features/compose/types';

/**
 * "Jump to settings" over the preview player: an outline around the marked part of the frame
 * under the pointer and a round pencil inside it (its tooltip names the settings) that opens
 * them. Measuring is the screen's (`usePreviewTargets`); this only draws.
 */
defineProps<{
  hovered: PreviewTargetView | null;
}>();

const emit = defineEmits<{
  /** The box over the player (this overlay's parent), measured against. */
  root: [element: HTMLElement | null];
  /** The pointer is on the pencil: keep its part (the part under the pencil may be another). */
  hold: [on: boolean];
  edit: [target: EditTargetRef];
}>();

const overlay = useTemplateRef<HTMLElement>('overlay');
onMounted(() => {
  emit('root', overlay.value?.parentElement ?? null);
});
onBeforeUnmount(() => {
  emit('root', null);
});

/** The pencil's inset from the part's top-left corner, CSS pixels. */
const INSET = 6;

const edit = (target: PreviewTargetView): void => {
  emit('edit', target.field ? { section: target.section, field: target.field } : { section: target.section });
};
</script>

<template>
  <div ref="overlay" class="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
    <template v-if="hovered">
      <div
        class="absolute rounded-md outline-1 outline-white/80 outline-solid shadow-[0_0_0_2px_rgba(0,0,0,0.25)]"
        :style="{
          left: `${hovered.box.left}px`,
          top: `${hovered.box.top}px`,
          width: `${hovered.box.width}px`,
          height: `${hovered.box.height}px`,
        }"
      />
      <Tooltip :delay-duration="150">
        <TooltipTrigger as-child>
          <button
            type="button"
            class="pointer-events-auto absolute flex size-6 cursor-pointer items-center justify-center rounded-full border bg-background/90 text-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-background hover:text-primary"
            :style="{ left: `${hovered.box.left + INSET}px`, top: `${hovered.box.top + INSET}px` }"
            :aria-label="`Edit: ${hovered.label}`"
            @pointerenter="emit('hold', true)"
            @pointerleave="emit('hold', false)"
            @click="edit(hovered)"
          >
            <Pencil class="size-3" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="left" :side-offset="6">{{ hovered.label }}</TooltipContent>
      </Tooltip>
    </template>
  </div>
</template>
