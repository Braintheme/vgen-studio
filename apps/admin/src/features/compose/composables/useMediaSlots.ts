import {
  isSlotOff,
  slotGroupOf,
  isSlotRequired,
  slotAccepts,
  type MediaAssetDto,
  type MediaInfo,
  type MediaWarning,
  type TemplateDefinition,
} from '@vgen/shared';
import { computed, reactive, watch, type ComputedRef, type Ref } from 'vue';
import { useNotify } from '@/composables/useNotify';
import { slotIds } from '@/lib/slot-items';
import { compareFileNames } from '@/lib/file-names';
import { orderByName, pairOf } from '@/lib/media-pairs';
import { useMediaAssets, useUploadMediaMutation } from '@/queries/media';
import type { DraftMedia } from '@/stores/compose-draft';
import { ACCEPT_BY_SLOT_KIND } from '@/features/compose/constants';
import type { MediaSlotView, SlotActionView } from '@/features/compose/types';
import type { MediaSetter } from './useSlotItems';

export interface MediaSlotsState {
  readonly slots: ComputedRef<readonly MediaSlotView[]>;
  readonly actions: ComputedRef<readonly SlotActionView[]>;
  /** Template checks on the chosen media (non-blocking). */
  readonly warnings: ComputedRef<readonly MediaWarning[]>;
  /** Assets of all slots, for the preview. */
  readonly assets: ComputedRef<ReadonlyMap<string, MediaAssetDto>>;
  /** Uploads into a slot; two or more files on a paired slot fill both (by file name). */
  readonly upload: (slotKey: string, files: readonly File[]) => Promise<void>;
  /**
   * Puts already uploaded files (from the library) into a slot: appended to a list, else replaced.
   * Two ids on a paired slot fill both, in the given order (before, after).
   */
  readonly pick: (slotKey: string, ids: readonly string[]) => void;
  readonly clear: (slotKey: string) => void;
  /** List slots: removes one item / moves an item to another position. */
  readonly removeAt: (slotKey: string, index: number) => void;
  /** List slots: puts another file in an item's place (its position and item settings stay). */
  readonly replaceAt: (slotKey: string, index: number, id: string) => void;
  readonly move: (slotKey: string, from: number, to: number) => void;
  /** List slots: orders the items by file name (pairs of an export land next to each other). */
  readonly sortByName: (slotKey: string) => void;
  /** Grouped slots: swaps an item with its partner in the group (before <-> after). */
  readonly swapInGroup: (slotKey: string, index: number) => void;
  readonly runAction: (action: SlotActionView) => void;
  /** Marks empty required slots; true when all are filled. */
  readonly validate: () => boolean;
}

/** Shown on a slot whose setting is off: its files stay but do not reach the video. */
const SLOT_OFF_NOTE = 'Turned off: not used';

const toInfo = (asset: MediaAssetDto): MediaInfo => ({
  assetId: asset.id,
  kind: asset.kind,
  mime: asset.mime,
  width: asset.width,
  height: asset.height,
  durationSec: asset.durationSec,
});

/** Media slots of a template: uploads, current assets, slot actions and template checks. */
export const useMediaSlots = (
  template: TemplateDefinition,
  media: ComputedRef<DraftMedia>,
  setMedia: MediaSetter,
  /** Reports an automatic fix (media deleted since the draft was saved). */
  report: (line: string) => void,
  /** Current settings: a setting can turn a slot off (`requiredWhen`). */
  settings: Readonly<Ref<unknown>>,
): MediaSlotsState => {
  const notify = useNotify();
  const uploadMutation = useUploadMediaMutation();
  // Per-slot upload progress (0..1) and last error.
  const uploads = reactive(new Map<string, number>());
  const errors = reactive(new Map<string, string>());

  const allIds = computed(() => template.mediaSlots.flatMap((slot) => slotIds(media.value[slot.key])));
  const { assets, missingIds } = useMediaAssets(allIds);

  // Drafts may point at media deleted since, or at a file of the wrong kind: drop those.
  const kindMismatches = computed(() =>
    template.mediaSlots.flatMap((slot) =>
      slotIds(media.value[slot.key]).filter((id) => {
        const asset = assets.value.get(id);
        return asset !== undefined && !slotAccepts(slot.kind, asset.kind);
      }),
    ),
  );
  watch(
    () => [...missingIds.value, ...kindMismatches.value],
    (invalid) => {
      if (invalid.length === 0) return;
      const drop = new Set(invalid);
      setMedia(
        Object.fromEntries(
          Object.entries(media.value).map(([key, value]) => [
            key,
            typeof value === 'string'
              ? drop.has(value)
                ? null
                : value
              : (value?.filter((id) => !drop.has(id)) ?? null),
          ]),
        ),
      );
      report('Deleted media were removed from the slots.');
    },
  );

  const slots = computed<MediaSlotView[]>(() =>
    template.mediaSlots.map((slot) => {
      const off = isSlotOff(slot, settings.value);
      return {
        key: slot.key,
        kind: slot.kind,
        label: slot.label,
        description: off ? SLOT_OFF_NOTE : (slot.description ?? null),
        required: isSlotRequired(slot, settings.value),
        multiple: slot.multiple !== undefined,
        maxItems: slot.multiple?.max ?? 1,
        // A conditional group (`groupWhen`) shows only while its setting is on.
        group: slotGroupOf(slot, settings.value),
        paired: !slot.multiple && pairOf(template.ui?.slotActions, slot.key) !== null,
        accept: ACCEPT_BY_SLOT_KIND[slot.kind],
        assets: slotIds(media.value[slot.key])
          .map((id) => assets.value.get(id))
          .filter((asset): asset is MediaAssetDto => asset !== undefined),
        uploadProgress: uploads.get(slot.key) ?? null,
        error: off ? null : (errors.get(slot.key) ?? null),
      };
    }),
  );

  const actions = computed<SlotActionView[]>(() =>
    (template.ui?.slotActions ?? []).map((action, index) => ({
      id: `${action.type}-${index}`,
      label: action.label,
      slots: action.slots,
      enabled: action.slots.some((key) => slotIds(media.value[key]).length > 0),
    })),
  );

  const warnings = computed<readonly MediaWarning[]>(() => {
    if (!template.checkMedia) return [];
    const infos = Object.fromEntries(
      template.mediaSlots.map((slot) => {
        const found = slotIds(media.value[slot.key])
          .map((id) => assets.value.get(id))
          .filter((asset): asset is MediaAssetDto => asset !== undefined)
          .map(toInfo);
        return [slot.key, slot.multiple ? found : (found[0] ?? null)];
      }),
    );
    return template.checkMedia(infos);
  });

  /** Two or more files on a paired single slot: the first two by name fill before and after. */
  const uploadPair = async (pair: readonly [string, string], files: readonly File[]): Promise<void> => {
    const accepted = orderByName(files, (file) => file.name).slice(0, 2);
    if (accepted.length < files.length) {
      notify.warning(
        `${String(accepted.length)} of ${String(files.length)} files added`,
        'A before / after pair takes two photos.',
      );
    }
    pair.forEach((key) => {
      uploads.set(key, 0);
      errors.delete(key);
    });
    try {
      const uploaded = await uploadMutation.mutateAsync({
        files: accepted,
        onProgress: (fraction) => {
          pair.forEach((key) => uploads.set(key, fraction));
        },
      });
      const [first, second] = orderByName(uploaded, (asset) => asset.originalName);
      setMedia({ ...media.value, [pair[0]]: first?.id ?? null, [pair[1]]: second?.id ?? null });
    } catch (error) {
      pair.forEach((key) => errors.set(key, error instanceof Error ? error.message : 'Upload failed'));
      notify.error('Could not upload the photos', error);
    } finally {
      pair.forEach((key) => uploads.delete(key));
    }
  };

  const upload = async (slotKey: string, files: readonly File[]): Promise<void> => {
    const slot = template.mediaSlots.find((candidate) => candidate.key === slotKey);
    if (!slot || files.length === 0) return;
    const pair = slot.multiple ? null : pairOf(template.ui?.slotActions, slotKey);
    if (pair && files.length >= 2) {
      await uploadPair(pair, files);
      return;
    }
    // Only what fits is uploaded: a list slot keeps up to `max`, a single slot one file.
    const room = slot.multiple ? Math.max(0, slot.multiple.max - slotIds(media.value[slotKey]).length) : 1;
    // Grouped slots (before/after pairs) take each upload in file name order.
    const ordered = slotGroupOf(slot, settings.value)
      ? [...files].sort((a, b) => compareFileNames(a.name, b.name))
      : files;
    const accepted = ordered.slice(0, room);
    if (accepted.length < files.length) {
      notify.warning(
        `${slot.label}: ${String(accepted.length)} of ${String(files.length)} files added`,
        `This slot holds up to ${String(slot.multiple?.max ?? 1)}.`,
      );
    }
    if (accepted.length === 0) return;
    uploads.set(slotKey, 0);
    errors.delete(slotKey);
    try {
      const uploaded = await uploadMutation.mutateAsync({
        files: accepted,
        onProgress: (fraction) => {
          uploads.set(slotKey, fraction);
        },
      });
      const ids = uploaded.map((asset) => asset.id);
      const next = slot.multiple
        ? [...slotIds(media.value[slotKey]), ...ids].slice(0, slot.multiple.max)
        : (ids[0] ?? null);
      setMedia({ ...media.value, [slotKey]: next });
    } catch (error) {
      errors.set(slotKey, error instanceof Error ? error.message : 'Upload failed');
      notify.error(`Could not upload ${slot.label.toLowerCase()}`, error);
    } finally {
      uploads.delete(slotKey);
    }
  };

  const pick = (slotKey: string, ids: readonly string[]): void => {
    const slot = template.mediaSlots.find((candidate) => candidate.key === slotKey);
    if (!slot || ids.length === 0) return;
    const pair = slot.multiple ? null : pairOf(template.ui?.slotActions, slotKey);
    const [first, second] = ids;
    if (pair && first !== undefined && second !== undefined) {
      pair.forEach((key) => errors.delete(key));
      setMedia({ ...media.value, [pair[0]]: first, [pair[1]]: second });
      return;
    }
    const current = slotIds(media.value[slotKey]);
    const next = slot.multiple
      ? [...current, ...ids.filter((id) => !current.includes(id))].slice(0, slot.multiple.max)
      : (ids[0] ?? null);
    errors.delete(slotKey);
    setMedia({ ...media.value, [slotKey]: next });
  };

  return {
    slots,
    actions,
    warnings,
    assets,
    upload,
    pick,
    clear: (slotKey) => {
      setMedia({
        ...media.value,
        [slotKey]: template.mediaSlots.find((slot) => slot.key === slotKey)?.multiple ? [] : null,
      });
    },
    removeAt: (slotKey, index) => {
      setMedia({ ...media.value, [slotKey]: slotIds(media.value[slotKey]).filter((_, i) => i !== index) });
    },
    replaceAt: (slotKey, index, id) => {
      const ids = slotIds(media.value[slotKey]);
      if (index < 0 || index >= ids.length || ids[index] === id) return;
      // A list never holds one file twice (item settings are matched by id).
      if (ids.includes(id)) {
        notify.warning('This file is in the slot already', 'Pick another one, or move that item instead.');
        return;
      }
      ids[index] = id;
      errors.delete(slotKey);
      setMedia({ ...media.value, [slotKey]: ids }, { slotKey, index });
    },
    move: (slotKey, from, to) => {
      const ids = slotIds(media.value[slotKey]);
      const [moved] = ids.splice(from, 1);
      if (moved === undefined || to < 0 || to > ids.length) return;
      ids.splice(to, 0, moved);
      setMedia({ ...media.value, [slotKey]: ids });
    },
    sortByName: (slotKey) => {
      const nameOf = (id: string): string => assets.value.get(id)?.originalName ?? '';
      const ids = slotIds(media.value[slotKey]).sort((a, b) => compareFileNames(nameOf(a), nameOf(b)));
      setMedia({ ...media.value, [slotKey]: ids });
    },
    swapInGroup: (slotKey, index) => {
      const slot = template.mediaSlots.find((candidate) => candidate.key === slotKey);
      const size = slot ? slotGroupOf(slot, settings.value)?.size : undefined;
      if (!size) return;
      const ids = slotIds(media.value[slotKey]);
      const start = index - (index % size);
      // Mirror position in the group: in a pair, the other item.
      const partner = start + (size - 1 - (index - start));
      const current = ids[index];
      const other = ids[partner];
      if (partner === index || current === undefined || other === undefined) return;
      ids[index] = other;
      ids[partner] = current;
      setMedia({ ...media.value, [slotKey]: ids });
    },
    runAction: (action) => {
      const [first, second] = action.slots;
      setMedia({
        ...media.value,
        [first]: media.value[second] ?? null,
        [second]: media.value[first] ?? null,
      });
    },
    validate: () => {
      let valid = true;
      for (const slot of template.mediaSlots) {
        if (isSlotRequired(slot, settings.value) && slotIds(media.value[slot.key]).length === 0) {
          errors.set(slot.key, `${slot.label} is required`);
          valid = false;
        }
      }
      return valid;
    },
  };
};
