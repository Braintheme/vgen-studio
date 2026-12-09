<script setup lang="ts">
import FieldHint from '@/components/schema-form/FieldHint.vue';
import FieldsPopover from '@/components/schema-form/FieldsPopover.vue';
import type { FieldSpec } from '@/lib/schema-form';
import type { FieldOf } from '@/components/schema-form/types';

/**
 * A group of fields as one compact row (label, a summary of the values, colour swatches) that
 * opens a popover with the fields themselves, like a site builder's typography control. The
 * fields come from the parent (`cell` slot) and render with the regular widgets.
 */
defineProps<{
  field: FieldOf<'popover'>;
}>();

defineSlots<{ cell: (props: { field: FieldSpec }) => unknown }>();
</script>

<template>
  <div class="flex items-center justify-between gap-3">
    <!-- A plain label: FormLabel only works inside a FormField. -->
    <span v-if="field.hint" class="flex items-center gap-1.5">
      <span class="text-sm font-medium">{{ field.label }}</span>
      <FieldHint :hint="field.hint" />
    </span>
    <span v-else class="text-sm font-medium">{{ field.label }}</span>
    <FieldsPopover :label="field.label" :fields="field.fields" class="max-w-[70%]">
      <template #cell="cell"><slot name="cell" v-bind="cell" /></template>
    </FieldsPopover>
  </div>
</template>
