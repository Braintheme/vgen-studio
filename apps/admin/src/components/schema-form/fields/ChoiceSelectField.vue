<script setup lang="ts">
import FieldHint from '@/components/schema-form/FieldHint.vue';
import FieldsPopover from '@/components/schema-form/FieldsPopover.vue';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { FieldSpec } from '@/lib/schema-form';
import type { FieldOf } from '@/components/schema-form/types';

const props = defineProps<{
  field: FieldOf<'select'> | FieldOf<'font'>;
}>();

/** Renders a field of the choice's own settings (`field.side`). */
defineSlots<{ cell?: (props: { field: FieldSpec }) => unknown }>();

/** Select works with strings; restore the option's original type (e.g. numbers). */
const toValue = (raw: unknown): string | number | undefined =>
  props.field.options.find((option) => String(option.value) === String(raw))?.value;
</script>

<template>
  <FormField v-slot="{ value, handleChange }" :name="field.path">
    <FormItem>
      <div v-if="field.hint" class="flex items-center gap-1.5">
        <FormLabel>{{ field.label }}</FormLabel>
        <FieldHint :hint="field.hint" />
      </div>
      <FormLabel v-else>{{ field.label }}</FormLabel>
      <div class="flex items-center gap-2">
        <Select :model-value="String(value)" @update:model-value="(raw) => handleChange(toValue(raw))">
          <FormControl>
            <SelectTrigger class="w-full min-w-0 flex-1">
              <SelectValue />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            <SelectItem
              v-for="option in field.options"
              :key="String(option.value)"
              :value="String(option.value)"
            >
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <FieldsPopover
          v-if="field.side"
          :label="field.side.label"
          :fields="field.side.fields"
          class="h-9 shrink-0"
        >
          <template #cell="cell"><slot name="cell" v-bind="cell" /></template>
        </FieldsPopover>
      </div>
      <FormMessage />
    </FormItem>
  </FormField>
</template>
