<script setup lang="ts">
import FieldHint from '@/components/schema-form/FieldHint.vue';
import { FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form';
import { Switch } from '@/components/ui/switch';
import type { FieldOf } from '@/components/schema-form/types';

defineProps<{
  field: FieldOf<'switch'>;
}>();
</script>

<template>
  <FormField v-slot="{ value, handleChange }" :name="field.path">
    <FormItem class="flex items-center justify-between gap-4">
      <div v-if="field.hint" class="flex items-center gap-1.5">
        <FormLabel>{{ field.label }}</FormLabel>
        <FieldHint :hint="field.hint" />
      </div>
      <FormLabel v-else>{{ field.label }}</FormLabel>
      <FormControl>
        <Switch :model-value="value === true" @update:model-value="handleChange" />
      </FormControl>
    </FormItem>
  </FormField>
</template>
