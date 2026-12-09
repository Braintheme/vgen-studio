import type { EditTargetRef } from '@vgen/shared';
import { nextTick, onBeforeUnmount, shallowRef, type ShallowRef, type WritableComputedRef } from 'vue';
import { fieldMatches, FORM_FIELD_ATTRIBUTE, FORM_SECTION_ATTRIBUTE } from '@/lib/edit-targets';

/** How long the jumped-to section / field stays highlighted, ms. */
const HIGHLIGHT_MS = 1800;

export interface SettingsJumpState {
  /** The section (and field) just jumped to, highlighted for a moment. */
  readonly highlight: Readonly<ShallowRef<EditTargetRef | null>>;
  /** Opens the section, scrolls to it (or to the field in it) and highlights it. */
  readonly jumpTo: (target: EditTargetRef) => void;
}

const fieldElement = (section: Element, field: string): Element | null =>
  [...section.querySelectorAll(`[${FORM_FIELD_ATTRIBUTE}]`)].find((element) =>
    (element.getAttribute(FORM_FIELD_ATTRIBUTE) ?? '').split(' ').some((path) => fieldMatches(path, field)),
  ) ?? null;

/** Jumps from a part of the preview to its settings in the form (`collapsed`: folded sections). */
export const useSettingsJump = (collapsed: WritableComputedRef<readonly string[]>): SettingsJumpState => {
  const highlight = shallowRef<EditTargetRef | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const jumpTo = (target: EditTargetRef): void => {
    if (collapsed.value.includes(target.section)) {
      collapsed.value = collapsed.value.filter((id) => id !== target.section);
    }
    highlight.value = target;
    clearTimeout(timer);
    timer = setTimeout(() => {
      highlight.value = null;
    }, HIGHLIGHT_MS);
    void nextTick(() => {
      const section = document.querySelector(`[${FORM_SECTION_ATTRIBUTE}="${CSS.escape(target.section)}"]`);
      if (!section) return;
      const field = target.field ? fieldElement(section, target.field) : null;
      (field ?? section).scrollIntoView({ behavior: 'smooth', block: field ? 'center' : 'start' });
    });
  };

  onBeforeUnmount(() => {
    clearTimeout(timer);
  });

  return { highlight, jumpTo };
};
