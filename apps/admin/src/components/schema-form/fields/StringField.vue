<script setup lang="ts">
import FieldHint from '@/components/schema-form/FieldHint.vue';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { FieldOf } from '@/components/schema-form/types';

defineProps<{
  field: FieldOf<'string'>;
}>();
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
        <component
          :is="field.multiline ? Textarea : Input"
          :model-value="String(value ?? '')"
          :maxlength="field.maxLength ?? undefined"
          @update:model-value="handleChange"
        />
      </FormControl>
      <FormMessage />
    </FormItem>
  </FormField>
</template>
