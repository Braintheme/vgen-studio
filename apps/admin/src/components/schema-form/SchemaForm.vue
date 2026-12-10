<script setup lang="ts">
import { ChevronDown, RotateCcw } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import type { EditTargetRef } from '@vgen/shared';
import { fieldMatches, FORM_FIELD_ATTRIBUTE, FORM_SECTION_ATTRIBUTE } from '@/lib/edit-targets';
import { formFieldPaths, type FieldSpec, type FormSectionSpec } from '@/lib/schema-form';
import SchemaField from './SchemaField.vue';
import { widgetSlotName, type CustomFieldSpec, type WidgetSlotName } from './types';

/**
 * Renders a form from section/field specs (see lib/schema-form.ts). Must be used under a
 * vee-validate form (useSchemaForm in the screen's composable); fields bind by path.
 * Custom widgets are filled by the screen through `widget:<id>` slots; a custom field
 * without a slot is not shown. Sections fold; folded fields stay mounted (only hidden), so
 * their values stay in the form.
 */
const props = defineProps<{
  sections: readonly FormSectionSpec[];
  /** A section (and field) to highlight for a moment (jumped to from the preview). */
  highlight?: EditTargetRef | null;
}>();

const emit = defineEmits<{
  /** A section's "Reset" button: these settings back to their defaults. */
  reset: [paths: readonly string[]];
}>();

/** Ids of the folded sections. */
const collapsed = defineModel<readonly string[]>('collapsed', { default: () => [] });

defineSlots<Partial<Record<WidgetSlotName, (props: { field: CustomFieldSpec }) => unknown>>>();

const HIGHLIGHT = 'ring-2 ring-primary ring-offset-4 ring-offset-card';

const sectionLit = (id: string): boolean =>
  props.highlight?.section === id && props.highlight.field === undefined;
const fieldLit = (sectionId: string, field: FieldSpec): boolean => {
  const target = props.highlight;
  if (target?.section !== sectionId || target.field === undefined) return false;
  const marked = target.field;
  return formFieldPaths(field).some((path) => fieldMatches(path, marked));
};

const setOpen = (id: string, open: boolean): void => {
  const rest = collapsed.value.filter((value) => value !== id);
  collapsed.value = open ? rest : [...rest, id];
};
</script>

<template>
  <div class="grid grid-cols-1 gap-4">
    <Collapsible
      v-for="section in sections"
      :key="section.id"
      :open="!collapsed.includes(section.id)"
      :unmount-on-hide="false"
      as-child
      @update:open="(open: boolean) => setOpen(section.id, open)"
    >
      <Card
        :[FORM_SECTION_ATTRIBUTE]="section.id"
        class="scroll-mt-4 gap-0 py-0 transition-shadow"
        :class="sectionLit(section.id) ? HIGHLIGHT : ''"
      >
        <CardHeader class="flex items-center gap-1 px-0">
          <CollapsibleTrigger
            class="group flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-4 py-3 text-left"
          >
            <CardTitle class="text-sm">{{ section.title }}</CardTitle>
            <ChevronDown
              class="text-muted-foreground size-4 shrink-0 transition-transform group-data-[state=closed]:-rotate-90"
            />
          </CollapsibleTrigger>
          <Button
            v-if="section.resetPaths"
            type="button"
            variant="ghost"
            size="sm"
            class="text-muted-foreground mr-2 h-7 gap-1 px-2 text-xs"
            :aria-label="`Reset ${section.title}`"
            @click="emit('reset', section.resetPaths)"
          >
            <RotateCcw class="size-3" />
            Reset
          </Button>
        </CardHeader>
        <CollapsibleContent>
          <CardContent class="grid grid-cols-1 gap-4 px-4 pt-1 pb-4">
            <div
              v-for="field in section.fields"
              :key="field.path"
              :[FORM_FIELD_ATTRIBUTE]="formFieldPaths(field).join(' ')"
              class="rounded-md transition-shadow empty:hidden"
              :class="fieldLit(section.id, field) ? HIGHLIGHT : ''"
            >
              <slot v-if="field.kind === 'custom'" :name="widgetSlotName(field.widget)" :field="field" />
              <SchemaField v-else :field="field" />
            </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  </div>
</template>
