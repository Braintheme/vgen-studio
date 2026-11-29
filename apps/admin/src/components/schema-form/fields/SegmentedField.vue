<script setup lang="ts">
import FieldHint from '@/components/schema-form/FieldHint.vue';
import { computed } from 'vue';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import CurveIcon from '@/components/schema-form/CurveIcon.vue';
import { curvePoints, OPTION_ICONS } from '@/components/schema-form/option-icons';
import type { FieldOf } from '@/components/schema-form/types';

const props = defineProps<{
  field: FieldOf<'segmented'>;
}>();

const toValue = (raw: unknown): string | number | undefined =>
  props.field.options.find((option) => String(option.value) === String(raw))?.value;

/** Options with icons render as tiles: a large icon above the label. */
const withIcons = computed(() => props.field.options.some((option) => option.icon !== null));
/** Many tiles go into a grid as wide as there is room for (up to four options keep one row). */
const wraps = computed(() => withIcons.value && props.field.options.length > 4);
/** Options with their curve (an easing choice draws its shape instead of an icon). */
const tiles = computed(() =>
  props.field.options.map((option) => ({ option, curve: curvePoints(option.icon) })),
);
</script>

<template>
  <FormField v-slot="{ value, handleChange }" :name="field.path">
    <FormItem>
      <div v-if="field.hint" class="flex items-center gap-1.5">
        <FormLabel>{{ field.label }}</FormLabel>
        <FieldHint :hint="field.hint" />
      </div>
      <FormLabel v-else>{{ field.label }}</FormLabel>
      <FormControl>
        <!-- A segmented control always has a value: ignore "deselect" clicks (empty value). -->
        <ToggleGroup
          type="single"
          variant="outline"
          class="w-full"
          :class="wraps && 'grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))]'"
          :spacing="withIcons ? 2 : 0"
          :model-value="String(value)"
          @update:model-value="(raw) => raw && handleChange(toValue(raw))"
        >
          <ToggleGroupItem
            v-for="{ option, curve } in tiles"
            :key="String(option.value)"
            :value="String(option.value)"
            class="flex-1"
            :class="[
              withIcons &&
                'h-auto flex-col gap-1.5 rounded-md py-3 data-[state=on]:border-primary data-[state=on]:text-foreground',
              wraps && 'w-full',
            ]"
          >
            <CurveIcon v-if="curve" :points="curve" class="size-10" style="height: 2.25rem" />
            <component
              :is="OPTION_ICONS[option.icon]"
              v-else-if="option.icon && OPTION_ICONS[option.icon]"
              class="size-6"
              :stroke-width="1.5"
            />
            {{ option.label }}
          </ToggleGroupItem>
        </ToggleGroup>
      </FormControl>
      <FormMessage />
    </FormItem>
  </FormField>
</template>
