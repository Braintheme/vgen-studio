<script setup lang="ts">
import { ChevronLeft, ChevronRight, Plus, Trash2, TriangleAlert } from '@lucide/vue';
import { LOOK_PRESET_IDS, LOOK_PRESET_LABELS, type LookPresetId, type TextLook } from '@vgen/shared';
import { computed } from 'vue';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { TextInspectorView } from '@/features/compose/types';
import InspectorAppearance from './InspectorAppearance.vue';
import InspectorColor from './InspectorColor.vue';
import InspectorSlider from './InspectorSlider.vue';
import InspectorTypography from './InspectorTypography.vue';

/**
 * Settings of the text layer selected on the frame (or picked by its tab): its words, a
 * ready-made look, font, colours, plate, outline and shadow, the scene's darkening, and whether
 * a style change reaches every scene.
 */
const props = defineProps<{
  view: TextInspectorView;
  /** The main text's style changes in every scene. */
  everywhere: boolean;
}>();

const emit = defineEmits<{
  select: [id: string];
  scene: [index: number];
  addBlock: [];
  removeBlock: [id: string];
  text: [value: string];
  look: [patch: Partial<TextLook>];
  scrim: [value: number];
  everywhere: [value: boolean];
  samePosition: [];
  preset: [id: LookPresetId];
  accent: [color: string];
}>();

const isFixed = computed(() => props.view.layerId === 'cta' || props.view.layerId === 'brand');
</script>

<template>
  <!-- One widget over many values: labelled with plain elements (no FormLabel). -->
  <div class="grid grid-cols-1 gap-5" data-text-editor-zone>
    <div class="grid grid-cols-1 gap-2">
      <div class="flex items-center justify-between gap-2">
        <p class="text-sm font-medium">Text on the frame</p>
        <div v-if="view.sceneCount > 1" class="flex items-center gap-1 text-xs text-muted-foreground">
          <Button
            size="icon-xs"
            variant="ghost"
            :disabled="view.scene === 0"
            aria-label="Previous scene"
            @click="emit('scene', view.scene - 1)"
          >
            <ChevronLeft />
          </Button>
          <span class="tabular-nums">Scene {{ view.scene + 1 }} / {{ view.sceneCount }}</span>
          <Button
            size="icon-xs"
            variant="ghost"
            :disabled="view.scene >= view.sceneCount - 1"
            aria-label="Next scene"
            @click="emit('scene', view.scene + 1)"
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
      <p class="text-xs text-muted-foreground">
        Click a text on the preview to pick it, drag to move, double-click to retype.
      </p>
      <div class="flex flex-wrap gap-1">
        <Button
          v-for="tab in view.tabs"
          :key="tab.id"
          size="xs"
          :variant="tab.id === view.layerId ? 'default' : 'outline'"
          @click="emit('select', tab.id)"
        >
          {{ tab.label }}
        </Button>
        <Button
          size="icon-xs"
          variant="outline"
          :disabled="!view.canAddBlock"
          title="Add a text block to this scene"
          aria-label="Add a text block"
          @click="emit('addBlock')"
        >
          <Plus />
        </Button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-2">
      <span class="text-sm">Ready-made looks</span>
      <div class="grid grid-cols-3 gap-1">
        <Button
          v-for="id in LOOK_PRESET_IDS"
          :key="id"
          size="xs"
          :variant="view.preset === id ? 'default' : 'outline'"
          @click="emit('preset', id)"
        >
          {{ LOOK_PRESET_LABELS[id] }}
        </Button>
      </div>
      <p class="text-xs text-muted-foreground">For the main text of every scene; blocks follow it.</p>
      <InspectorColor
        :model-value="view.accent"
        label="Accent colour (whole video)"
        @update:model-value="(value) => emit('accent', value)"
      />
    </div>

    <div v-if="view.textEditable" class="grid grid-cols-1 gap-2">
      <Textarea
        :model-value="view.text"
        rows="3"
        aria-label="Layer text"
        placeholder="Your text here"
        @update:model-value="(value) => emit('text', String(value))"
      />
      <p class="text-xs text-muted-foreground">Wrap words in *stars* to accent them.</p>
      <Button
        v-if="view.isBlock"
        size="sm"
        variant="outline"
        class="justify-self-start"
        @click="emit('removeBlock', view.layerId)"
      >
        <Trash2 /> Delete this block
      </Button>
    </div>
    <p v-if="view.note" class="text-xs text-muted-foreground">{{ view.note }}</p>
    <p v-if="view.missingGlyphs" class="flex items-start gap-1.5 text-xs text-amber-600 dark:text-amber-400">
      <TriangleAlert class="mt-px size-3.5 shrink-0" />
      This font has no Cyrillic letters: another font draws them. Pick one marked “Cyrillic”.
    </p>

    <InspectorTypography :look="view.look" @look="(patch) => emit('look', patch)" />
    <InspectorAppearance :look="view.look" @look="(patch) => emit('look', patch)" />

    <InspectorSlider
      :model-value="view.scrim"
      label="Darken under the text"
      :min="0"
      :max="100"
      unit="%"
      @update:model-value="(value) => emit('scrim', value)"
    />

    <div v-if="view.sceneCount > 1 && !view.isBlock && !isFixed" class="grid grid-cols-1 gap-3">
      <label class="flex items-center justify-between gap-3 text-sm">
        Change the style in every scene
        <Switch :model-value="everywhere" @update:model-value="(value) => emit('everywhere', value)" />
      </label>
      <Button
        v-if="view.layerId === 'main'"
        size="sm"
        variant="outline"
        class="justify-self-start"
        @click="emit('samePosition')"
      >
        Same place in every scene
      </Button>
    </div>
  </div>
</template>
