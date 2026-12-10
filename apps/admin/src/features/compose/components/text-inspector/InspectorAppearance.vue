<script setup lang="ts">
import { ACCENT_MODES, PLATE_MODES, type AccentMode, type PlateMode, type TextLook } from '@vgen/shared';
import InspectorColor from './InspectorColor.vue';
import InspectorSegments from './InspectorSegments.vue';
import InspectorSlider from './InspectorSlider.vue';
import { lookBinding } from './look-binding';

/** The text inspector's colour, plate, outline and shadow sections. */
const props = defineProps<{
  look: TextLook;
}>();

const emit = defineEmits<{
  look: [patch: Partial<TextLook>];
}>();

const PLATE_LABELS: Readonly<Record<PlateMode, string>> = {
  none: 'None',
  lines: 'Per line',
  box: 'Box',
  pill: 'Pill',
};
const ACCENT_LABELS: Readonly<Record<AccentMode, string>> = {
  color: 'Colour',
  marker: 'Marker',
  underline: 'Underline',
};
const plateOptions = PLATE_MODES.map((value) => ({ value, label: PLATE_LABELS[value] }));
const accentOptions = ACCENT_MODES.map((value) => ({ value, label: ACCENT_LABELS[value] }));

const bind = lookBinding(
  () => props.look,
  (patch) => {
    emit('look', patch);
  },
);
const color = bind('color');
const accentColor = bind('accentColor');
const accentMode = bind('accentMode');
const plate = bind('plate');
const plateColor = bind('plateColor');
const plateOpacity = bind('plateOpacity');
const radius = bind('radius');
const padding = bind('padding');
const strokeWidth = bind('strokeWidth');
const strokeColor = bind('strokeColor');
const shadow = bind('shadow');
</script>

<template>
  <div class="grid grid-cols-1 gap-3">
    <span class="text-sm font-medium">Colour</span>
    <InspectorColor v-model="color" label="Text" />
    <InspectorColor v-model="accentColor" label="Accent of this layer" />
    <InspectorSegments v-model="accentMode" :options="accentOptions" label="Accent style" />
  </div>

  <div class="grid grid-cols-1 gap-3">
    <span class="text-sm font-medium">Plate</span>
    <InspectorSegments v-model="plate" :options="plateOptions" label="Plate" />
    <template v-if="plate !== 'none'">
      <InspectorColor v-model="plateColor" label="Plate colour" />
      <InspectorSlider v-model="plateOpacity" label="Opacity" :min="0" :max="100" unit="%" />
      <InspectorSlider v-if="plate !== 'pill'" v-model="radius" label="Corners" :min="0" :max="120" />
      <InspectorSlider v-model="padding" label="Padding" :min="0" :max="120" />
    </template>
  </div>

  <div class="grid grid-cols-1 gap-3">
    <span class="text-sm font-medium">Outline and shadow</span>
    <InspectorSlider v-model="strokeWidth" label="Outline" :min="0" :max="30" :step="0.5" :decimals="1" />
    <InspectorColor v-if="strokeWidth > 0" v-model="strokeColor" label="Outline colour" />
    <InspectorSlider v-model="shadow" label="Shadow" :min="0" :max="100" />
  </div>
</template>
