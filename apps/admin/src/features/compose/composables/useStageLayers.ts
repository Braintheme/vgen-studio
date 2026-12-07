import { useEventListener, useResizeObserver } from '@vueuse/core';
import {
  TEXT_BOX_ATTRIBUTE,
  TEXT_GROUP_ATTRIBUTE,
  TEXT_LAYER_ATTRIBUTE,
  type PlayerHandle,
  type PlayerState,
} from '@vgen/shared';
import {
  computed,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type Ref,
  type ShallowRef,
} from 'vue';
import type { StageBox, StageSize } from '@/lib/text-stage';
import type { StageLayerView } from '@/features/compose/types';

/** Layers fainter than this (a scene's text still fading in) cannot be picked. */
const MIN_OPACITY = 0.05;

/** Whether the player plays (the editor steps aside then), from its state events. */
export const usePlayerPlaying = (player: Readonly<Ref<PlayerHandle | null>>): Ref<boolean> => {
  const playing = ref(false);
  let unsubscribe: (() => void) | null = null;
  watch(
    player,
    (handle) => {
      unsubscribe?.();
      playing.value = false;
      unsubscribe =
        handle?.subscribe((state: PlayerState) => {
          playing.value = state.playing;
        }) ?? null;
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    unsubscribe?.();
  });
  return playing;
};

const opacityUpTo = (element: Element, root: Element): number => {
  let opacity = 1;
  for (let node: Element | null = element; node && node !== root; node = node.parentElement) {
    opacity *= Number(getComputedStyle(node).opacity);
  }
  return opacity;
};

export interface StageLayersState {
  /** The text layers on the shown frame, in composition pixels. */
  readonly layers: Readonly<ShallowRef<readonly StageLayerView[]>>;
  /** Screen pixels per composition pixel. */
  readonly ratio: ComputedRef<number>;
  /** Measure again now (e.g. right after an edit). */
  readonly refresh: () => void;
}

/**
 * Finds the text layers an engine drew into the preview player (`@vgen/shared` text-layers dom
 * marks) under `frame`'s parent and measures them relative to `frame` (the composition's box).
 * Measures only while `active` (the player is paused): the DOM changes every frame in playback.
 */
export const useStageLayers = (
  frame: Readonly<Ref<HTMLElement | null>>,
  size: () => StageSize,
  active: () => boolean,
): StageLayersState => {
  const layers = shallowRef<readonly StageLayerView[]>([]);
  const width = ref(0);
  const ratio = computed(() => (width.value > 0 ? width.value / size().width : 1));
  let pending = 0;

  const measure = (): void => {
    pending = 0;
    const element = frame.value;
    const root = element?.parentElement;
    if (!element || !root || !active()) {
      layers.value = [];
      return;
    }
    const origin = element.getBoundingClientRect();
    width.value = origin.width;
    const scale = origin.width > 0 ? origin.width / size().width : 1;
    const local = (rect: DOMRect): StageBox => ({
      left: (rect.left - origin.left) / scale,
      top: (rect.top - origin.top) / scale,
      width: rect.width / scale,
      height: rect.height / scale,
    });
    layers.value = [...root.querySelectorAll<HTMLElement>(`[${TEXT_BOX_ATTRIBUTE}]`)].flatMap((box) => {
      const row = box.closest<HTMLElement>(`[${TEXT_LAYER_ATTRIBUTE}]`);
      const id = box.getAttribute(TEXT_BOX_ATTRIBUTE);
      if (!row || !id || getComputedStyle(box).visibility === 'hidden') return [];
      if (opacityUpTo(box, root) < MIN_OPACITY) return [];
      return [
        {
          id,
          scene: Number(box.getAttribute(TEXT_GROUP_ATTRIBUTE) ?? 0),
          row: local(row.getBoundingClientRect()),
          box: local(box.getBoundingClientRect()),
        },
      ];
    });
  };

  const refresh = (): void => {
    if (pending) return;
    pending = requestAnimationFrame(measure);
  };

  // The player re-renders after every edit, seek and font load: measure once it has.
  const observer = new MutationObserver(refresh);
  watch(
    [frame, active],
    ([element, isActive]) => {
      observer.disconnect();
      const root = element?.parentElement;
      if (root && isActive) {
        observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
      }
      refresh();
    },
    { immediate: true, flush: 'post' },
  );
  useResizeObserver(frame, refresh);
  useEventListener(document.fonts, 'loadingdone', refresh);
  void document.fonts.ready.then(refresh);
  onBeforeUnmount(() => {
    observer.disconnect();
    if (pending) cancelAnimationFrame(pending);
  });

  return { layers, ratio, refresh };
};
