import {
  resolveTemplateDefaults,
  valueAtPath,
  type MediaAssetDto,
  type TemplateDefinition,
} from '@vgen/shared';
import { computed, type ComputedRef } from 'vue';
import { itemFields } from '@/lib/schema-form';
import { reorderItemSettings, sameIds, slotIds } from '@/lib/slot-items';
import { cloneJson } from '@/lib/utils';
import type { DraftMedia } from '@/stores/compose-draft';
import type { SlotItemsView } from '@/features/compose/types';
import type { SettingsValues } from './useComposeForm';

/** A list slot's item that a new file took the place of ("Replace"): the file inherits its settings. */
export interface MediaReplace {
  readonly slotKey: string;
  readonly index: number;
}

/** Sets the draft's media; `replace` names the item a "Replace" changed. */
export type MediaSetter = (media: DraftMedia, replace?: MediaReplace) => void;

export interface SlotItemsDeps {
  readonly template: TemplateDefinition;
  readonly media: ComputedRef<DraftMedia>;
  readonly setMedia: MediaSetter;
  /** Reactive form values. */
  readonly values: Readonly<SettingsValues>;
  readonly setFieldValue: (path: string, value: unknown) => void;
}

/** The entry with its fragment and length fields back to the blank entry's. */
const withoutFragment = (
  entry: unknown,
  blank: unknown,
  items: { readonly range?: string; readonly length?: string } | undefined,
): unknown => {
  if (typeof entry !== 'object' || entry === null) return entry;
  const source = typeof blank === 'object' && blank !== null ? (blank as Record<string, unknown>) : {};
  const result: Record<string, unknown> = { ...(entry as Record<string, unknown>) };
  for (const key of [items?.range, items?.length]) {
    if (key !== undefined) result[key] = cloneJson(source[key] ?? null);
  }
  return result;
};

/** An entry with every default, as the template's schema fills it (`{}` if it cannot). */
const blankEntry = (template: TemplateDefinition, field: string): unknown => {
  const path = field.split('.');
  const settings: Record<string, unknown> = structuredClone(resolveTemplateDefaults(template));
  let node: Record<string, unknown> = settings;
  for (const key of path.slice(0, -1)) {
    node = node[key] as Record<string, unknown>;
  }
  node[path.at(-1) ?? ''] = [{}];
  const parsed = template.settingsSchema.safeParse(settings);
  return (parsed.success ? valueAtPath(parsed.data, `${field}.0`) : undefined) ?? {};
};

/**
 * Wraps `setMedia` so that list slots with item settings (`MediaSlot.items`) keep each file's
 * settings with the file: whatever changes the list (upload, library, move, sort, removal,
 * cleanup of deleted files) moves the settings array the same way, in the same step.
 */
export const useSlotItems = ({
  template,
  media,
  setMedia,
  values,
  setFieldValue,
}: SlotItemsDeps): MediaSetter => {
  const slots = template.mediaSlots.flatMap((slot) =>
    slot.items ? [{ slot, field: slot.items.field, blank: blankEntry(template, slot.items.field) }] : [],
  );
  if (slots.length === 0) return setMedia;
  // A stored draft (or a project made by a script) may hold fewer entries than files. Entries
  // of an empty list (text typed before any file) wait for the files.
  for (const { slot, field, blank } of slots) {
    const ids = slotIds(media.value[slot.key]);
    if (ids.length === 0) continue;
    const entries = valueAtPath(values, field);
    const list = Array.isArray(entries) ? entries : [];
    if (list.length !== ids.length) setFieldValue(field, reorderItemSettings(ids, ids, list, blank));
  }
  return (next, replace) => {
    for (const { slot, field, blank } of slots) {
      const before = slotIds(media.value[slot.key]);
      const after = slotIds(next[slot.key]);
      if (sameIds(before, after)) continue;
      const entries = valueAtPath(values, field);
      const replacedAt = replace?.slotKey === slot.key ? replace.index : undefined;
      const settings = reorderItemSettings(
        before,
        after,
        Array.isArray(entries) ? entries : [],
        blank,
        replacedAt,
      );
      // A replacing file keeps the item's settings but not the old video's fragment.
      if (replacedAt !== undefined) {
        settings[replacedAt] = withoutFragment(settings[replacedAt], blank, slot.items);
      }
      setFieldValue(field, settings);
    }
    setMedia(next, replace);
  };
};

export interface SlotItemViewsDeps {
  readonly template: TemplateDefinition;
  /** JSON Schema of the settings (where each entry's fields come from). */
  readonly schema: Readonly<Record<string, unknown>>;
  readonly hidden: readonly string[];
  readonly media: ComputedRef<DraftMedia>;
  readonly assets: ComputedRef<ReadonlyMap<string, MediaAssetDto>>;
}

/** The items of each list slot with item settings, by the path of their settings array. */
export const useSlotItemViews = ({
  template,
  schema,
  hidden,
  media,
  assets,
}: SlotItemViewsDeps): ComputedRef<Readonly<Record<string, SlotItemsView>>> =>
  computed(() =>
    Object.fromEntries(
      template.mediaSlots.flatMap((slot) => {
        if (!slot.items) return [];
        const field = slot.items.field;
        const items = slotIds(media.value[slot.key]).flatMap((id, index) => {
          const asset = assets.value.get(id);
          if (!asset || asset.kind === 'audio') return [];
          return [
            {
              index,
              assetId: id,
              kind: asset.kind,
              name: asset.originalName,
              thumbUrl: asset.thumbUrl ?? asset.previewUrl,
              durationSec: asset.kind === 'video' ? asset.durationSec : null,
              fields: itemFields(schema, field, index, asset.kind, hidden),
            },
          ];
        });
        return [[field, { slotKey: slot.key, slotLabel: slot.label, items }]];
      }),
    ),
  );
