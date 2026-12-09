<script setup lang="ts">
import { SlidersHorizontal } from '@lucide/vue';
import { useFormValues } from 'vee-validate';
import { computed, type HTMLAttributes } from 'vue';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { summarizeFields, type FieldSpec } from '@/lib/schema-form';
import { cn } from '@/lib/utils';

/**
 * A button with a summary of some fields (values, colour swatches) that opens the fields in a
 * popover. The fields come from the parent (`cell` slot) and render with the regular widgets.
 */
const props = defineProps<{
  label: string;
  fields: readonly FieldSpec[];
  class?: HTMLAttributes['class'];
}>();

defineSlots<{ cell: (props: { field: FieldSpec }) => unknown }>();

const values = useFormValues();
const summary = computed(() => summarizeFields(props.fields, values.value));
</script>

<template>
  <Popover>
    <PopoverTrigger as-child>
      <Button
        type="button"
        variant="outline"
        size="sm"
        :class="cn('h-8 min-w-0 gap-2 font-normal', props.class)"
        :aria-label="`Edit ${label.toLowerCase()}`"
      >
        <span
          v-for="(color, index) in summary.colors"
          :key="index"
          class="size-3.5 shrink-0 rounded-full border"
          :style="{ backgroundColor: color }"
        />
        <span v-if="summary.text" class="truncate text-muted-foreground">{{ summary.text }}</span>
        <SlidersHorizontal class="size-4 shrink-0" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" class="grid max-h-[70vh] w-80 gap-4 overflow-y-auto">
      <p class="text-sm font-semibold">{{ label }}</p>
      <template v-for="child in fields" :key="child.path">
        <slot name="cell" :field="child" />
      </template>
    </PopoverContent>
  </Popover>
</template>
