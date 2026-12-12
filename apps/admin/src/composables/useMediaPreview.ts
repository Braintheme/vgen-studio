import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { stepId } from '@/lib/media-preview';

export interface MediaPreviewState {
  /** The file shown large, or `null`: the preview is closed. */
  readonly openId: Ref<string | null>;
  readonly open: (id: string) => void;
  readonly close: () => void;
  readonly step: (delta: -1 | 1) => void;
  readonly canPrevious: ComputedRef<boolean>;
  readonly canNext: ComputedRef<boolean>;
}

/** Which library file the preview shows; previous / next walk the files on screen (`order`). */
export const useMediaPreview = (order: () => readonly string[]): MediaPreviewState => {
  const openId = ref<string | null>(null);
  // A file that left the screen (another page, a filter, a refetch) closes the preview for good.
  watch(order, (ids) => {
    if (openId.value !== null && !ids.includes(openId.value)) openId.value = null;
  });
  const neighbour = (delta: -1 | 1): string | null =>
    openId.value === null ? null : stepId(order(), openId.value, delta);
  return {
    openId,
    open: (id) => {
      openId.value = id;
    },
    close: () => {
      openId.value = null;
    },
    step: (delta) => {
      const next = neighbour(delta);
      if (next !== null) openId.value = next;
    },
    canPrevious: computed(() => neighbour(-1) !== null),
    canNext: computed(() => neighbour(1) !== null),
  };
};
