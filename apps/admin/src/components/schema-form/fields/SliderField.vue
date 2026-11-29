<script setup lang="ts">
import FieldHint from '@/components/schema-form/FieldHint.vue';
import ResettableSlider from '@/components/common/ResettableSlider.vue';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import type { FieldOf } from '@/components/schema-form/types';

const props = defineProps<{
  field: FieldOf<'slider'>;
}>();

const decimals = Math.max(0, -Math.floor(Math.log10(props.field.step)));
const display = (value: unknown): string =>
  `${typeof value === 'number' ? value.toFixed(decimals) : '—'}${props.field.unit ? ` ${props.field.unit}` : ''}`;
</script>

<template>
  <FormField v-slot="{ value, handleChange }" :name="field.path">
    <FormItem>
      <div class="flex items-center justify-between">
        <div v-if="field.hint" class="flex items-center gap-1.5">
          <FormLabel>{{ field.label }}</FormLabel>
          <FieldHint :hint="field.hint" />
        </div>
        <FormLabel v-else>{{ field.label }}</FormLabel>
        <span class="text-xs tabular-nums text-muted-foreground">{{ display(value) }}</span>
      </div>
      <FormControl>
        <ResettableSlider
          :model-value="typeof value === 'number' ? value : field.min"
          :min="field.min"
          :max="field.max"
          :step="field.step"
          :reset-value="field.defaultValue"
          @update:model-value="handleChange"
        />
      </FormControl>
      <FormMessage />
    </FormItem>
  </FormField>
</template>
