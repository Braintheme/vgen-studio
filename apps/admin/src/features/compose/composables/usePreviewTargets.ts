import { useEventListener } from '@vueuse/core';
import { onBeforeUnmount, shallowRef, type Ref, type ShallowRef } from 'vue';
import { clipBox, editTargetOf, markAt, markBox, markShown } from '@/lib/edit-targets';
import type { PreviewTargetView } from '@/features/compose/types';

export interface PreviewTargetsState {
  /** The box over the player the targets are measured against (set by the overlay). */
  readonly root: Ref<HTMLElement | null>;
  /** The marked part of the frame under the pointer, if any. */
  readonly hovered: Readonly<ShallowRef<PreviewTargetView | null>>;
  /**
   * Keeps the hovered part while the pointer is on its pencil (the part under the pencil may be
   * another one); its box is still measured, so the pencil follows it in playback.
   */
  readonly hold: (on: boolean) => void;
}

/**
 * "Jump to settings" on the preview: finds the part of the frame under the pointer that the
 * engine marked with its settings group (`@vgen/shared` edit-targets) and measures it. While the
 * pointer stays over the player, the box is measured every animation frame, so it follows the
 * part in playback. `labels`: the shown form sections' titles by id (a hidden section: no target).
 */
export const usePreviewTargets = (
  labels: () => Readonly<Record<string, string>>,
  enabled: () => boolean,
): PreviewTargetsState => {
  const root = shallowRef<HTMLElement | null>(null);
  const hovered = shallowRef<PreviewTargetView | null>(null);
  let pointer: { x: number; y: number } | null = null;
  let pending = 0;
  let held = false;
  let current: Element | null = null;

  const measure = (): void => {
    pending = 0;
    const element = root.value;
    if (!element || !pointer || !enabled()) {
      hovered.value = null;
      return;
    }
    // A held part that left the frame (faded out, replaced) lets go: its pencil goes with it,
    // so no `pointerleave` would ever release the hold.
    if (held && !(current && markShown(current, element))) held = false;
    const mark = held ? current : markAt(element, pointer.x, pointer.y);
    current = mark;
    const target = mark ? editTargetOf(mark) : null;
    const label = target ? labels()[target.section] : undefined;
    const origin = element.getBoundingClientRect();
    const box = mark && label !== undefined ? markBox(mark, origin) : null;
    hovered.value =
      target && label !== undefined && box
        ? { ...target, label, box: clipBox(box, origin.width, origin.height) }
        : null;
    if (!hovered.value) held = false;
    pending = requestAnimationFrame(measure);
  };

  useEventListener(root, 'pointermove', (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    if (!pending) pending = requestAnimationFrame(measure);
  });
  useEventListener(root, 'pointerleave', () => {
    pointer = null;
    held = false;
    current = null;
    hovered.value = null;
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
  });
  onBeforeUnmount(() => {
    if (pending) cancelAnimationFrame(pending);
  });

  const hold = (on: boolean): void => {
    held = on;
  };

  return { root, hovered, hold };
};
