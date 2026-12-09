import { resolveTemplateDefaults, valueAtPath, type BaseProps, type TemplateDefinition } from '@vgen/shared';
import { z } from 'zod';
import { useSchemaForm, type SchemaFormState, type SchemaValues } from '@/composables/useSchemaForm';
import { buildFormSections, childPaths, type FormSectionSpec, type SectionLayout } from '@/lib/schema-form';
import {
  HIDDEN_PATHS,
  LEADING_SECTIONS,
  STILLS_HIDDEN_PATHS,
  OTHER_SECTION,
  TEMPLATE_ROOTS,
  TRAILING_SECTIONS,
} from '@/features/compose/constants';

/** Editable values are free-form while typing; the validated output is the template settings. */
export type SettingsValues = SchemaValues;
export type TemplateSettings = Omit<BaseProps, 'media'>;

export interface ComposeFormState extends SchemaFormState<TemplateSettings> {
  readonly sections: readonly FormSectionSpec[];
  /** JSON Schema of the settings (input side), the sections' source. */
  readonly schema: Readonly<Record<string, unknown>>;
  /** Paths the form does not show. */
  readonly hidden: readonly string[];
  /** Puts the given settings back to the template defaults (a section's "Reset"). */
  readonly resetPaths: (paths: readonly string[]) => void;
}

/** Section layout: base sections, the template's own groups, leftovers, then style/music. */
const layoutFor = (template: TemplateDefinition, schema: Record<string, unknown>): SectionLayout[] => {
  const groups = (template.ui?.groups ?? []).map((group) => ({
    id: group.id,
    title: group.label,
    paths: group.fields,
    ...(group.popovers ? { popovers: group.popovers } : {}),
    ...(group.sideSettings ? { sideSettings: group.sideSettings } : {}),
    ...(group.visibleWhen ? { visibleWhen: group.visibleWhen } : {}),
    ...(group.fieldsWhen ? { fieldsWhen: group.fieldsWhen } : {}),
    ...(group.resettable ? { resettable: true } : {}),
  }));
  const grouped = new Set(
    groups.flatMap((group) => [
      ...group.paths,
      ...(group.sideSettings ?? []).flatMap((side) => side.fields),
      ...(group.popovers ?? []).flatMap((popover) => popover.fields),
    ]),
  );
  const leftovers = TEMPLATE_ROOTS.flatMap((root) => childPaths(schema, root)).filter(
    (path) => !grouped.has(path),
  );
  return [...LEADING_SECTIONS, ...groups, { ...OTHER_SECTION, paths: leftovers }, ...TRAILING_SECTIONS];
};

/** The settings form of a template (everything except media), generated from its schema. */
export const useComposeForm = (
  template: TemplateDefinition,
  initialSettings: Readonly<Record<string, unknown>>,
): ComposeFormState => {
  const schema = z.toJSONSchema(template.settingsSchema, { io: 'input', unrepresentable: 'any' }) as Record<
    string,
    unknown
  >;
  const hidden = [
    ...HIDDEN_PATHS,
    ...(template.output === 'stills' ? STILLS_HIDDEN_PATHS : []),
    ...(template.ui?.hiddenFields ?? []),
  ];
  const form = useSchemaForm(template.settingsSchema, { ...initialSettings });
  const defaults = resolveTemplateDefaults(template);
  return {
    ...form,
    schema,
    hidden,
    resetPaths: (paths) => {
      for (const path of paths) form.setFieldValue(path, structuredClone(valueAtPath(defaults, path)));
    },
    sections: buildFormSections(schema, layoutFor(template, schema), hidden),
  };
};
