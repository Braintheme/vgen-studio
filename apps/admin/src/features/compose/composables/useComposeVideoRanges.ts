import {
  resolveTemplateDefaults,
  slotItemLengthPath,
  slotRangePath,
  type MediaAssetDto,
  type MediaSlot,
  type TemplateDefinition,
} from '@vgen/shared';
import { computed, watch, type ComputedRef } from 'vue';
import { slotIds } from '@/lib/slot-items';
import { itemFields, type FieldSpec, type FormSectionSpec } from '@/lib/schema-form';
import { valueAtPath } from '@/lib/utils';
import {
  isSameRange,
  startRange,
  type SlotTrim,
  type VideoRangeLimits,
  type VideoRangeValue,
} from '@/lib/video-range';
import type { DraftMedia } from '@/stores/compose-draft';
import type { VideoRangeSource } from '@/features/compose/types';
import type { SettingsValues } from './useComposeForm';

export interface ComposeVideoRangesDeps {
  readonly template: TemplateDefinition;
  readonly sections: readonly FormSectionSpec[];
  /** JSON Schema of the settings: where item ranges find their bounds. */
  readonly schema: Readonly<Record<string, unknown>>;
  /** Reactive form values. */
  readonly values: Readonly<SettingsValues>;
  readonly setFieldValue: (path: string, value: unknown) => void;
  readonly media: ComputedRef<DraftMedia>;
  readonly assets: ComputedRef<ReadonlyMap<string, MediaAssetDto>>;
}

export interface ComposeVideoRangesState {
  /** The video each `video-range` field trims, by field path (null while its slot is empty). */
  readonly sources: ComputedRef<Readonly<Record<string, VideoRangeSource | null>>>;
  /**
   * Fragments chosen in the media dialog (asset id -> fragment): the next time these videos land
   * in a slot, they start with them instead of the default fragment.
   */
  readonly prefill: (slotKey: string, fragments: ReadonlyMap<string, VideoRangeValue>) => void;
  /** A slot's fragment rules (for the media dialog's trimmer), or null: the slot has no range. */
  readonly trimOf: (slotKey: string) => SlotTrim | null;
}

const toSource = (asset: MediaAssetDto): VideoRangeSource => ({
  url: asset.video?.proxyUrl ?? asset.url,
  posterUrl: asset.previewUrl,
  durationSec: asset.durationSec ?? 0,
  filmstrip: asset.video?.filmstrip ?? null,
});

const rangeAt = (values: unknown, path: string): VideoRangeValue | null => {
  const value = valueAtPath(values, path) as Partial<VideoRangeValue> | undefined;
  return typeof value?.startSec === 'number' && typeof value.endSec === 'number'
    ? { startSec: value.startSec, endSec: value.endSec }
    : null;
};

/** Bounds and the preferred length of a range field. */
interface RangeRule {
  readonly bounds: { readonly min: number; readonly max: number };
  readonly preferredSec: number;
}

/** A video in a slot and the range field that trims it. */
interface RangeTarget {
  readonly slotKey: string;
  readonly path: string;
  readonly asset: MediaAssetDto;
  readonly rule: RangeRule;
  /** An item of a list slot: its range moves with it, so a new path is not a new video. */
  readonly item: boolean;
  /** Where the item mirrors its fragment's length (`MediaSlotItems.length`), if anywhere. */
  readonly lengthPath: string | undefined;
}

const ruleOf = (field: FieldSpec | undefined, preferredSec: number | undefined): RangeRule => {
  const bounds = field?.kind === 'custom' && field.limits ? field.limits : { min: 0, max: Infinity };
  return { bounds, preferredSec: preferredSec ?? bounds.min };
};

/**
 * Videos in slots and the fragments chosen from them (a slot's own range, or each item's in a
 * list slot with item settings): a new video starts with the default fragment, and a stored
 * fragment is kept inside the video and the template's limits. Items that mirror their length
 * get it from the fragment.
 */
export const useComposeVideoRanges = ({
  template,
  sections,
  schema,
  values,
  setFieldValue,
  media,
  assets,
}: ComposeVideoRangesDeps): ComposeVideoRangesState => {
  const defaults = resolveTemplateDefaults(template);
  const fields = sections.flatMap((section) => section.fields);

  // The rule of each slot's range field (items: the same field in every entry).
  const rules = new Map<string, RangeRule>();
  for (const slot of template.mediaSlots) {
    if (slot.items?.range !== undefined) {
      const suffix = `.0.${slot.items.range}`;
      const field = itemFields(schema, slot.items.field, 0, 'video').find((candidate) =>
        candidate.path.endsWith(suffix),
      );
      const endSec = field?.kind === 'custom' ? field.defaults['endSec'] : undefined;
      rules.set(slot.key, ruleOf(field, typeof endSec === 'number' ? endSec : undefined));
    } else if (slot.range !== undefined) {
      const path = slot.range;
      const field = fields.find((candidate) => candidate.path === path);
      rules.set(slot.key, ruleOf(field, rangeAt(defaults, path)?.endSec));
    }
  }

  const targetsOf = (slot: MediaSlot): RangeTarget[] => {
    const rule = rules.get(slot.key);
    if (!rule) return [];
    return slotIds(media.value[slot.key]).flatMap((id, index) => {
      const asset = assets.value.get(id);
      const path = slotRangePath(slot, index);
      return asset?.kind === 'video' && path !== undefined
        ? [
            {
              slotKey: slot.key,
              path,
              asset,
              rule,
              item: slot.items?.range !== undefined,
              lengthPath: slotItemLengthPath(slot, index),
            },
          ]
        : [];
    });
  };
  const targets = computed(() => template.mediaSlots.flatMap(targetsOf));
  /**
   * Fragments from the media dialog (slot key -> asset id -> fragment), kept until their video is
   * in the slot with a known length.
   */
  const pending = new Map<string, Map<string, VideoRangeValue>>();

  // Single slots keep their field (null while empty); items have one field per video.
  const sources = computed(() => {
    const empty = template.mediaSlots.flatMap((slot) =>
      slot.items === undefined && slot.range !== undefined ? [[slot.range, null] as const] : [],
    );
    return Object.fromEntries([
      ...empty,
      ...targets.value.map((target) => [target.path, toSource(target.asset)] as const),
    ]);
  });

  const apply = (next: readonly RangeTarget[], previous: readonly RangeTarget[] | undefined): void => {
    const before = new Map((previous ?? []).map((target) => [target.path, target.asset.id]));
    for (const target of next) {
      const durationSec = target.asset.durationSec ?? 0;
      // A pending fragment waits for the length too.
      if (durationSec <= 0) continue;
      const limits: VideoRangeLimits = {
        durationSec,
        minSec: target.rule.bounds.min,
        maxSec: target.rule.bounds.max,
      };
      const current = rangeAt(values, target.path);
      // A newly picked video in a single slot (not the one restored with the draft) starts
      // from the top; a list item's range travels with it ("Replace" clears it: see
      // `useSlotItems`). A fragment chosen in the media dialog wins (also for a video picked again).
      const replaced = !target.item && before.has(target.path) && before.get(target.path) !== target.asset.id;
      const waiting = pending.get(target.slotKey);
      const pendingRange = waiting?.get(target.asset.id) ?? null;
      if (pendingRange) waiting?.delete(target.asset.id);
      const range = startRange({
        limits,
        preferredSec: target.rule.preferredSec,
        current,
        replaced,
        pending: pendingRange,
      });
      if (!current || !isSameRange(current, range)) setFieldValue(target.path, range);
    }
  };
  watch(targets, apply, { immediate: true });

  // Item lengths follow their fragments (the trimmer, a clamp, a new video).
  const lengths = computed(() =>
    targets.value.flatMap((target) => {
      const range = target.lengthPath === undefined ? null : rangeAt(values, target.path);
      return target.lengthPath === undefined || range === null
        ? []
        : [{ path: target.lengthPath, sec: Math.round((range.endSec - range.startSec) * 1000) / 1000 }];
    }),
  );
  watch(
    lengths,
    (next) => {
      for (const length of next) {
        if (valueAtPath(values, length.path) !== length.sec) setFieldValue(length.path, length.sec);
      }
    },
    { immediate: true },
  );

  return {
    sources,
    prefill: (slotKey, fragments) => {
      pending.set(slotKey, new Map(fragments));
      // Videos already in the slot (picked again) take their part now; new ones when they land.
      apply(targets.value, targets.value);
    },
    trimOf: (slotKey) => {
      const rule = rules.get(slotKey);
      return rule
        ? { minSec: rule.bounds.min, maxSec: rule.bounds.max, preferredSec: rule.preferredSec }
        : null;
    },
  };
};
