// What a template's media slot takes, in words (singular, plural).
import type { SlotMediaKind } from '@vgen/shared';

export const SLOT_KIND_NOUNS: Readonly<Record<SlotMediaKind, readonly [string, string]>> = {
  image: ['photo', 'photos'],
  video: ['video', 'videos'],
  visual: ['photo or video', 'photos or videos'],
};

/** "1 photo", "3 photos or videos". */
export const slotKindCount = (kind: SlotMediaKind, count: number): string =>
  `${String(count)} ${SLOT_KIND_NOUNS[kind][count === 1 ? 0 : 1]}`;
