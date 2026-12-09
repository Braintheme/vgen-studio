import { z } from 'zod';
import { AssetIdSchema } from '../ids.js';
import { valueAtPath } from '../util.js';
import type { UiVisibleWhen } from './ui-hints.js';

export const MEDIA_KINDS = ['image', 'audio', 'video'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/**
 * What a template slot takes (audio goes through `music`): photos, videos, or `visual`: either
 * one, item by item (e.g. the scenes of a reel, each a photo or a clip).
 */
export const SLOT_MEDIA_KINDS = ['image', 'video', 'visual'] as const;
export type SlotMediaKind = (typeof SLOT_MEDIA_KINDS)[number];

/** Whether a slot of `slotKind` takes a file of `kind`. */
export const slotAccepts = (slotKind: SlotMediaKind, kind: MediaKind): boolean =>
  slotKind === 'visual' ? kind === 'image' || kind === 'video' : kind === slotKind;

/** The file kinds a slot takes. */
export const slotFileKinds = (slotKind: SlotMediaKind): readonly ('image' | 'video')[] =>
  slotKind === 'visual' ? ['image', 'video'] : [slotKind];

/** A media input declared by a template (e.g. `before`, `after`, `slides`). */
export interface MediaSlot<K extends string = string> {
  readonly key: K;
  readonly kind: SlotMediaKind;
  readonly label: string;
  readonly description?: string;
  readonly required: boolean;
  /**
   * For an optional slot that a setting turns on and off: the slot must be filled while the field
   * holds one of the values. Otherwise it is off: it may stay empty and the template ignores it.
   */
  readonly requiredWhen?: UiVisibleWhen;
  /** Present for list slots (e.g. a slideshow); the value is then an array of asset ids. */
  readonly multiple?: { readonly min: number; readonly max: number };
  /**
   * List slots read in groups (e.g. before/after pairs: `{ size: 2, labels: ['Before', 'After'] }`):
   * the list must hold whole groups. The admin labels the items and sorts each upload by name.
   */
  readonly group?: MediaSlotGroup;
  /**
   * For a slot read in groups only in some modes (e.g. before/after pairs or single photos): the
   * group applies while the field holds one of the values; otherwise the list is read item by item
   * (no labels, any length). Without it the group always applies.
   */
  readonly groupWhen?: UiVisibleWhen;
  /**
   * Video slots: the props path of the `videoRangeField` that picks the used fragment
   * (e.g. `params.clip`). The worker cuts that fragment; the admin edits it next to the video.
   */
  readonly range?: string;
  /** List slots whose items each have their own settings (see `MediaSlotItems`). */
  readonly items?: MediaSlotItems;
  /**
   * Image slots of templates that zoom far into their photos: prepare them larger than the frame
   * needs. `oversample` multiplies the cover size (default 1.25, never upscaled past the original),
   * `maxSide` caps the long side (default 4096). Bigger photos cost render memory and time.
   */
  readonly resolution?: { readonly oversample: number; readonly maxSide: number };
}

/**
 * Settings of each item of a list slot: an array at `field` (a props path, e.g. `params.scenes`)
 * holds one entry per item, in the same order; the admin keeps it in step as items are added,
 * moved or removed. A missing entry means the entry's defaults. In each entry, the
 * `videoRangeField` at `range` (e.g. `clip`) picks the fragment of a video item.
 *
 * `length` (e.g. `durationSec`) names an entry's length in seconds, the one value a template's
 * timeline reads whatever the item is: a photo's own setting, a video's mirror of its fragment's
 * length (the admin keeps it in step with the trimmer), so the length is known from props alone.
 */
export interface MediaSlotItems {
  readonly field: string;
  readonly range?: string;
  readonly length?: string;
}

/**
 * Props path of the fragment a video in a slot is cut to: the item's own range for slots with
 * item settings, else the slot's. Undefined: the whole video.
 */
export const slotRangePath = (slot: MediaSlot, index: number): string | undefined =>
  slot.items?.range === undefined ? slot.range : `${slot.items.field}.${String(index)}.${slot.items.range}`;

/** Props path of an item's length mirror (`MediaSlotItems.length`), if the slot has one. */
export const slotItemLengthPath = (slot: MediaSlot, index: number): string | undefined =>
  slot.items?.length === undefined ? undefined : `${slot.items.field}.${String(index)}.${slot.items.length}`;

const idsIn = (value: unknown): readonly string[] =>
  typeof value === 'string'
    ? [value]
    : Array.isArray(value)
      ? value.filter((id) => typeof id === 'string')
      : [];

/**
 * Props with each video item's length mirror (`MediaSlotItems.length`) set from its fragment, cut
 * the way the worker cuts it (clamped to the video). The admin keeps the mirror while editing;
 * this keeps it for props that never went through the editor (a script's project, a bulk render).
 * `videoSecOf`: a file's length when it is a video, else null. Unchanged props are returned as is.
 */
export const withItemLengths = <P extends { readonly media: Readonly<Record<string, unknown>> }>(
  slots: readonly MediaSlot[],
  props: P,
  videoSecOf: (assetId: string) => number | null,
): P => {
  let result = props;
  for (const slot of slots) {
    const items = slot.items;
    if (items?.range === undefined || items.length === undefined) continue;
    for (const [index, id] of idsIn(props.media[slot.key]).entries()) {
      const videoSec = videoSecOf(id);
      const range = valueAtPath(result, `${items.field}.${String(index)}.${items.range}`);
      if (videoSec === null || typeof range !== 'object' || range === null) continue;
      const { startSec, endSec } = range as { startSec?: unknown; endSec?: unknown };
      if (typeof startSec !== 'number' || typeof endSec !== 'number') continue;
      const limit = videoSec > 0 ? videoSec : Number.POSITIVE_INFINITY;
      const start = Math.min(Math.max(0, startSec), Math.max(0, limit - 0.1));
      const length = Math.round(Math.max(0.1, Math.min(endSec, limit) - start) * 1000) / 1000;
      if (valueAtPath(result, `${items.field}.${String(index)}.${items.length}`) === length) continue;
      if (result === props) result = structuredClone(props);
      const list = valueAtPath(result, items.field) as Record<string, unknown>[];
      list[index] = { ...list[index], [items.length]: length };
    }
  }
  return result;
};

export interface MediaSlotGroup {
  readonly size: number;
  /** One label per position in a group. */
  readonly labels: readonly string[];
}

type SingleRequired = z.ZodType<string, string>;
type SingleOptional = z.ZodType<string | null, string | null | undefined>;
type MultipleRequired = z.ZodType<string[], string[]>;
type MultipleOptional = z.ZodType<string[], string[] | undefined>;

export type SlotValueSchema<S extends MediaSlot> = S extends { readonly multiple: object }
  ? S extends { readonly required: true }
    ? MultipleRequired
    : MultipleOptional
  : S extends { readonly required: true }
    ? SingleRequired
    : SingleOptional;

export type MediaShape<Slots extends readonly MediaSlot[]> = {
  [S in Slots[number] as S['key']]: SlotValueSchema<S>;
};

const slotValueSchema = (slot: MediaSlot): z.ZodType => {
  if (slot.multiple) {
    const { min, max } = slot.multiple;
    // A conditional group is checked with the settings (see `ungroupedSlots`).
    const group = slot.groupWhen ? undefined : slot.group;
    const list = group
      ? z
          .array(AssetIdSchema)
          .max(max)
          .refine(
            (items) => items.length % group.size === 0,
            `Add whole groups of ${String(group.size)} (${group.labels.join(', ')})`,
          )
      : z.array(AssetIdSchema).max(max);
    return slot.required
      ? list.min(min)
      : list
          // An optional list may be empty, but once used it must reach the minimum.
          .refine((items) => items.length === 0 || items.length >= min, `Add at least ${min} items`)
          .default([]);
  }
  return slot.required ? AssetIdSchema : AssetIdSchema.nullable().default(null);
};

export const mediaSchemaFromSlots = <const Slots extends readonly MediaSlot[]>(slots: Slots) => {
  const shape: Record<string, z.ZodType> = {};
  for (const slot of slots) {
    shape[slot.key] = slotValueSchema(slot);
  }
  // The runtime shape is built from the same slots the mapped type describes.
  return z.object(shape as MediaShape<Slots>).meta({ scope: 'content' });
};

/** A slot with `requiredWhen` whose setting is currently off (`values`: props or settings). */
export const isSlotOff = (slot: MediaSlot, values: unknown): boolean => {
  const when = slot.requiredWhen;
  if (!when) return false;
  const value = valueAtPath(values, when.field);
  return !when.equals.some((expected) => expected === value);
};

/** A slot's group for these values (`values`: props or settings), or null when it is read item by item. */
export const slotGroupOf = (slot: MediaSlot, values: unknown): MediaSlotGroup | null => {
  if (!slot.group) return null;
  const when = slot.groupWhen;
  if (!when) return slot.group;
  const value = valueAtPath(values, when.field);
  return when.equals.some((expected) => expected === value) ? slot.group : null;
};

/** Slots with a conditional group (`groupWhen`) that is on for these props but not whole. */
export const ungroupedSlots = (slots: readonly MediaSlot[], props: unknown): MediaSlot[] =>
  slots.filter((slot) => {
    const group = slot.groupWhen ? slotGroupOf(slot, props) : null;
    if (!group) return false;
    const value = valueAtPath(props, `media.${slot.key}`);
    return Array.isArray(value) && value.length % group.size !== 0;
  });

/** Whether a slot must be filled for these values (`values`: props or settings). */
export const isSlotRequired = (slot: MediaSlot, values: unknown): boolean =>
  slot.required || (slot.requiredWhen !== undefined && !isSlotOff(slot, values));

/** Slots with `requiredWhen` that must be filled for these props but are empty. */
export const missingConditionalSlots = (slots: readonly MediaSlot[], props: unknown): MediaSlot[] =>
  slots.filter((slot) => {
    if (!slot.requiredWhen || !isSlotRequired(slot, props)) return false;
    const value = valueAtPath(props, `media.${slot.key}`);
    return value === null || value === undefined || (Array.isArray(value) && value.length === 0);
  });

export const imageSlot = <const K extends string, const R extends boolean>(
  key: K,
  options: { label: string; required: R; description?: string },
): MediaSlot<K> & { readonly kind: 'image'; readonly required: R } => ({ key, kind: 'image', ...options });

export const videoSlot = <const K extends string, const R extends boolean>(
  key: K,
  options: { label: string; required: R; description?: string; range: string },
): MediaSlot<K> & { readonly kind: 'video'; readonly required: R } => ({ key, kind: 'video', ...options });

/** Metadata of an uploaded asset, as seen by template media checks. */
export interface MediaInfo {
  readonly assetId: string;
  readonly kind: MediaKind;
  readonly mime: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly durationSec: number | null;
}

export type MediaInfoMap = Readonly<Record<string, MediaInfo | readonly MediaInfo[] | null>>;

export interface MediaWarning {
  readonly code: string;
  readonly message: string;
  readonly severity: 'info' | 'warning';
  readonly slots?: readonly string[];
}
