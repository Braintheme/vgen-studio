<script setup lang="ts">
import { AlignCenter, AlignLeft, AlignRight } from '@lucide/vue';
import {
  ALL_FONTS,
  TEXT_SIZE_RANGE,
  type AnyFontId,
  type FontCategory,
  type TextAlign,
  type TextLook,
} from '@vgen/shared';
import { computed } from 'vue';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import InspectorSlider from './InspectorSlider.vue';
import { lookBinding } from './look-binding';

/** The text inspector's font section: font, weight, size, alignment, case, line height, spacing. */
const props = defineProps<{
  look: TextLook;
}>();

const emit = defineEmits<{
  look: [patch: Partial<TextLook>];
}>();

const CATEGORIES: readonly { readonly id: FontCategory; readonly label: string }[] = [
  { id: 'sans', label: 'Simple' },
  { id: 'display', label: 'Display' },
  { id: 'condensed', label: 'Condensed' },
  { id: 'serif', label: 'Serif' },
  { id: 'script', label: 'Handwritten' },
  { id: 'mono', label: 'Monospace' },
];
const WEIGHT_NAMES: Readonly<Record<number, string>> = {
  100: 'Thin',
  200: 'Extra light',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'Semibold',
  700: 'Bold',
  800: 'Extra bold',
  900: 'Black',
};
const ALIGNS: readonly { readonly value: TextAlign; readonly icon: typeof AlignLeft }[] = [
  { value: 'left', icon: AlignLeft },
  { value: 'center', icon: AlignCenter },
  { value: 'right', icon: AlignRight },
];

const fontGroups = CATEGORIES.map((category) => ({
  ...category,
  fonts: ALL_FONTS.filter((font) => font.category === category.id),
})).filter((group) => group.fonts.length > 0);

const weights = computed(
  () => ALL_FONTS.find((font) => font.id === props.look.font)?.weights ?? [props.look.weight],
);

const bind = lookBinding(
  () => props.look,
  (patch) => {
    emit('look', patch);
  },
);
const size = bind('size');
const lineHeight = bind('lineHeight');
const letterSpacing = bind('letterSpacing');

const isAlign = (value: unknown): value is TextAlign => ALIGNS.some((item) => item.value === value);
</script>

<template>
  <div class="grid grid-cols-1 gap-3">
    <span class="text-sm font-medium">Font</span>
    <Select
      :model-value="look.font"
      @update:model-value="(value) => emit('look', { font: value as AnyFontId })"
    >
      <SelectTrigger class="w-full" aria-label="Font">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup v-for="group in fontGroups" :key="group.id">
          <SelectLabel>{{ group.label }}</SelectLabel>
          <SelectItem v-for="font in group.fonts" :key="font.id" :value="font.id">
            {{ font.family
            }}<span v-if="font.cyrillic" class="text-xs text-muted-foreground"> · Cyrillic</span>
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
    <Select
      v-if="weights.length > 1"
      :model-value="String(look.weight)"
      @update:model-value="(value) => emit('look', { weight: Number(value) })"
    >
      <SelectTrigger class="w-full" aria-label="Weight">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="weight in weights" :key="weight" :value="String(weight)">
          {{ WEIGHT_NAMES[weight] ?? weight }} ({{ weight }})
        </SelectItem>
      </SelectContent>
    </Select>
    <p v-else class="text-xs text-muted-foreground">This font has one weight.</p>
    <InspectorSlider
      v-model="size"
      label="Size"
      :min="TEXT_SIZE_RANGE.min"
      :max="TEXT_SIZE_RANGE.max"
      unit="px"
    />
    <div class="flex gap-2">
      <ToggleGroup
        type="single"
        variant="outline"
        aria-label="Alignment"
        :model-value="look.align"
        @update:model-value="(raw) => isAlign(raw) && emit('look', { align: raw })"
      >
        <ToggleGroupItem
          v-for="item in ALIGNS"
          :key="item.value"
          :value="item.value"
          :aria-label="`Align ${item.value}`"
        >
          <component :is="item.icon" />
        </ToggleGroupItem>
      </ToggleGroup>
      <Toggle
        variant="outline"
        aria-label="Italic"
        :model-value="look.italic"
        @update:model-value="(value) => emit('look', { italic: value })"
      >
        <em>I</em>
      </Toggle>
      <Toggle
        variant="outline"
        aria-label="Capital letters"
        :model-value="look.uppercase"
        @update:model-value="(value) => emit('look', { uppercase: value })"
      >
        AA
      </Toggle>
    </div>
    <InspectorSlider
      v-model="lineHeight"
      label="Line height"
      :min="0.8"
      :max="2.4"
      :step="0.02"
      :decimals="2"
    />
    <InspectorSlider
      v-model="letterSpacing"
      label="Letter spacing"
      :min="-10"
      :max="40"
      :step="0.5"
      :decimals="1"
      unit="px"
    />
  </div>
</template>
