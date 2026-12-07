<script setup lang="ts">
import {
  layerStyleOf,
  layerTextOf,
  layerMaxLength,
  safeZoneInsets,
  type TextLayersDocument,
  type TextPosition,
} from '@vgen/shared';
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, type CSSProperties } from 'vue';
import {
  moveLayer,
  NO_GUIDES,
  percentBox as percentBoxOf,
  resizeLayer,
  STAGE_HANDLES,
  type StageBox,
  type StageDragStart,
  type StageGuides,
  type StageHandle,
} from '@/lib/text-stage';
import type { StageLayerView } from '@/features/compose/types';
import TextStageEditor from './TextStageEditor.vue';
import TextStageGuides from './TextStageGuides.vue';
import TextStageToolbar from './TextStageToolbar.vue';

/**
 * The on-frame text editor over the preview player: the text layers the engine drew on the
 * paused frame (measured by `useTextStage`) can be picked, dragged (snapping to the centre and
 * the safe zones; Alt: free), widened by their side handles, scaled by the corner one and
 * retyped by a double click. Steps aside while the player plays.
 */
const props = defineProps<{
  /** The composition's size. */
  width: number;
  height: number;
  layers: readonly StageLayerView[];
  /** Screen pixels per composition pixel. */
  ratio: number;
  playing: boolean;
  doc: TextLayersDocument;
  scene: number;
  selected: string | null;
  editing: string | null;
  editorStyle: CSSProperties;
  overflow: boolean;
  canUndo: boolean;
  canRedo: boolean;
  canAddBlock: boolean;
}>();

const emit = defineEmits<{
  /** The composition's box over the player, measured against. */
  frame: [element: HTMLElement | null];
  select: [scene: number, id: string | null];
  edit: [id: string | null];
  move: [id: string, patch: Partial<TextPosition>];
  /** A corner drag also scales the text. */
  resize: [id: string, patch: Partial<TextPosition>, size: number | null];
  text: [id: string, value: string];
  addBlock: [];
  undo: [];
  redo: [];
}>();

const root = useTemplateRef<HTMLDivElement>('root');
onMounted(() => {
  emit('frame', root.value);
});
onBeforeUnmount(() => {
  emit('frame', null);
});

const frameSize = computed(() => ({ width: props.width, height: props.height }));
const percentBox = (box: StageBox): CSSProperties => percentBoxOf(box, frameSize.value);

const isSelected = (layer: StageLayerView): boolean =>
  layer.scene === props.scene && layer.id === props.selected;
const editingLayer = computed(() =>
  props.editing === null
    ? null
    : (props.layers.find((layer) => layer.scene === props.scene && layer.id === props.editing) ?? null),
);
const maxLength = computed(() => layerMaxLength(props.editing ?? ''));

// Dragging -------------------------------------------------------------------------------------

interface Drag {
  readonly layer: StageLayerView;
  readonly handle: StageHandle | 'move';
  readonly x: number;
  readonly y: number;
  readonly start: StageDragStart;
  readonly size: number;
  moved: boolean;
}

let drag: Drag | null = null;
const dragging = ref(false);
const guides = ref<StageGuides>(NO_GUIDES);

const startDrag = (event: PointerEvent, layer: StageLayerView, handle: StageHandle | 'move'): void => {
  if (event.button !== 0 || (props.editing === layer.id && handle === 'move')) return;
  event.preventDefault();
  event.stopPropagation();
  // The frame takes the keys now (arrows, Delete), not the control focused before.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  emit('select', layer.scene, layer.id);
  const style = layerStyleOf(props.doc, layer.scene, layer.id);
  if (!style || !(event.currentTarget instanceof HTMLElement)) return;
  drag = {
    layer,
    handle,
    x: event.clientX,
    y: event.clientY,
    start: {
      frame: frameSize.value,
      safe: safeZoneInsets(props.width, props.height),
      row: layer.row,
      box: layer.box,
      anchor: style.position.anchor,
    },
    size: style.look.size,
    moved: false,
  };
  event.currentTarget.setPointerCapture(event.pointerId);
};

const onPointerMove = (event: PointerEvent): void => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 3) return;
  drag.moved = true;
  dragging.value = true;
  const dx = (event.clientX - drag.x) / props.ratio;
  const dy = (event.clientY - drag.y) / props.ratio;
  if (drag.handle === 'move') {
    const moved = moveLayer(drag.start, dx, dy, !event.altKey);
    guides.value = moved.guides;
    emit('move', drag.layer.id, moved.patch);
    return;
  }
  const resized = resizeLayer(drag.start, drag.handle, dx, drag.size);
  emit('resize', drag.layer.id, resized.position, resized.size ?? null);
};

const endDrag = (): void => {
  drag = null;
  dragging.value = false;
  guides.value = NO_GUIDES;
};

const startEditing = (layer: StageLayerView): void => {
  emit('select', layer.scene, layer.id);
  emit('edit', layer.id);
};
</script>

<template>
  <!-- Over the composition's box (the top of the player); takes clicks on its layers only. -->
  <div
    ref="root"
    class="pointer-events-none absolute inset-x-0 top-0 overflow-hidden rounded-t-lg"
    :style="{ aspectRatio: `${width} / ${height}` }"
    data-text-editor-zone
    data-text-stage
  >
    <template v-if="!playing">
      <TextStageGuides v-if="dragging" :width="width" :height="height" :guides="guides" />
      <div
        v-for="layer in layers"
        :key="`${layer.scene}:${layer.id}`"
        class="pointer-events-auto absolute cursor-move touch-none rounded-[2px] outline-offset-2 hover:outline hover:outline-1 hover:outline-white/70"
        :class="
          isSelected(layer) ? 'outline outline-2 outline-primary hover:outline-2 hover:outline-primary' : ''
        "
        :style="percentBox(layer.row)"
        :aria-label="`Text layer ${layer.id}`"
        role="button"
        @pointerdown="startDrag($event, layer, 'move')"
        @pointermove="onPointerMove"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @dblclick.stop="startEditing(layer)"
      >
        <template v-if="isSelected(layer) && editing !== layer.id">
          <span
            v-for="item in STAGE_HANDLES"
            :key="item.handle"
            class="absolute size-3 rounded-full border-2 border-primary bg-background"
            :class="item.class"
            :title="item.label"
            @pointerdown="startDrag($event, layer, item.handle)"
            @pointermove="onPointerMove"
            @pointerup="endDrag"
            @pointercancel="endDrag"
          />
        </template>
      </div>
      <TextStageEditor
        v-if="editingLayer"
        :key="`${editingLayer.scene}:${editingLayer.id}`"
        :value="layerTextOf(doc, scene, editingLayer.id)"
        :max-length="maxLength"
        :styles="{ ...percentBox(editingLayer.row), ...editorStyle }"
        @text="(value) => emit('text', editingLayer?.id ?? '', value)"
        @done="emit('edit', null)"
      />
      <TextStageToolbar
        :can-add-block="canAddBlock"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :overflow="overflow"
        @add-block="emit('addBlock')"
        @undo="emit('undo')"
        @redo="emit('redo')"
      />
    </template>
  </div>
</template>
