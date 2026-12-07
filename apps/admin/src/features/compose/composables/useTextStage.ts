import { useEventListener } from '@vueuse/core';
import {
  isTextBlockId,
  layerStyleOf,
  MAIN_LAYER,
  safeZoneInsets,
  TEXT_BOX_ATTRIBUTE,
  TEXT_GROUP_ATTRIBUTE,
  type PlayerHandle,
} from '@vgen/shared';
import {
  computed,
  nextTick,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type CSSProperties,
  type Ref,
  type ShallowRef,
} from 'vue';
import { freeTopPercent, isOutsideFrame, nudgeLayer, type StageSize } from '@/lib/text-stage';
import type { StageLayerView } from '@/features/compose/types';
import { usePlayerPlaying, useStageLayers } from './useStageLayers';
import type { TextLayersState } from './useTextLayers';

/** Marks elements whose clicks keep the selected text layer (the frame's layers, the inspector). */
const TEXT_EDITOR_ZONE = 'data-text-editor-zone';

export interface TextStageDeps {
  readonly text: TextLayersState;
  readonly player: Readonly<ShallowRef<PlayerHandle | null>>;
  /** The composition's size. */
  readonly size: ComputedRef<StageSize>;
}

export interface TextStageState {
  /** The composition's box over the player (the stage component reports it). */
  readonly frame: ShallowRef<HTMLElement | null>;
  readonly layers: Readonly<ShallowRef<readonly StageLayerView[]>>;
  /** Screen pixels per composition pixel. */
  readonly ratio: ComputedRef<number>;
  readonly playing: Readonly<Ref<boolean>>;
  /** Some text of the edited scene sticks out of the frame. */
  readonly overflow: ComputedRef<boolean>;
  /** The look of the text being typed on the frame (read from the drawn text). */
  readonly editorStyle: Readonly<Ref<CSSProperties>>;
  /** Adds a block in the first free band of the edited scene. */
  readonly addBlock: () => void;
}

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable);

/** A CSS rgb()/rgba() colour without its transparency. */
const opaque = (color: string): string =>
  color.replace(/^rgba\((\d+), (\d+), (\d+), [\d.]+\)$/, 'rgb($1, $2, $3)');

/** The look of a drawn text at the preview's scale, for a textarea laid over it. */
const drawnTextStyle = (box: HTMLElement): CSSProperties => {
  const text = box.firstElementChild;
  if (!(text instanceof HTMLElement)) return {};
  const css = getComputedStyle(text);
  // The plate is drawn on the box or (per line) on the text; the editor hides the drawn text.
  const plate = [getComputedStyle(box).backgroundColor, css.backgroundColor].find(
    (color) => color !== 'rgba(0, 0, 0, 0)',
  );
  const scale = box.getBoundingClientRect().width / Math.max(1, box.offsetWidth);
  const px = (value: string): string => {
    const number = Number.parseFloat(value);
    return Number.isFinite(number) ? `${String(number * scale)}px` : value;
  };
  return {
    fontFamily: css.fontFamily,
    fontWeight: css.fontWeight,
    fontStyle: css.fontStyle,
    fontSize: px(css.fontSize),
    lineHeight: px(css.lineHeight),
    letterSpacing: px(css.letterSpacing),
    textTransform: css.textTransform,
    textAlign: getComputedStyle(box).textAlign as CSSProperties['textAlign'],
    color: css.color,
    // Covers the drawn text, which follows every keystroke underneath.
    background: plate ? opaque(plate) : 'rgba(0, 0, 0, 0.85)',
  };
};

/**
 * The frame side of the text editor: the layers drawn on the paused preview, the keyboard
 * (Escape, Enter, Delete, arrows; ⌘Z lives in `useTextLayers`) and clicks elsewhere.
 */
export const useTextStage = ({ text, player, size }: TextStageDeps): TextStageState => {
  const frame = shallowRef<HTMLElement | null>(null);
  const playing = usePlayerPlaying(player);
  const { layers, ratio } = useStageLayers(
    frame,
    () => size.value,
    () => text.enabled && !playing.value,
  );
  const sceneLayers = computed(() => layers.value.filter((layer) => layer.scene === text.scene.value));
  const editorStyle = ref<CSSProperties>({});

  watch(
    () => text.editing.value,
    async (id) => {
      if (id === null) return;
      player.value?.pause();
      await nextTick();
      const box = frame.value?.parentElement?.querySelector<HTMLElement>(
        `[${TEXT_BOX_ATTRIBUTE}="${id}"][${TEXT_GROUP_ATTRIBUTE}="${String(text.scene.value)}"]`,
      );
      editorStyle.value = box ? drawnTextStyle(box) : {};
    },
  );

  if (text.enabled) {
    useEventListener(window, 'keydown', (event: KeyboardEvent) => {
      const id = text.selected.value;
      if (id === null || text.editing.value !== null || isTyping(event.target)) return;
      if (event.key === 'Escape') {
        text.select(text.scene.value, null);
      } else if ((event.key === 'Backspace' || event.key === 'Delete') && isTextBlockId(id)) {
        event.preventDefault();
        text.removeBlock(id);
      } else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        text.editing.value = id;
      } else {
        const position = layerStyleOf(text.doc.value, text.scene.value, id)?.position;
        const nudged = position ? nudgeLayer(position, event.key, event.shiftKey, size.value) : null;
        if (!nudged) return;
        event.preventDefault();
        text.patchPosition(id, nudged);
      }
    });
    useEventListener(document, 'pointerdown', (event: PointerEvent) => {
      if (text.selected.value === null) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(`[${TEXT_EDITOR_ZONE}]`)) return;
      text.select(text.scene.value, null);
    });
  }

  return {
    frame,
    layers,
    ratio,
    playing,
    overflow: computed(() => sceneLayers.value.some((layer) => isOutsideFrame(layer.box, size.value))),
    editorStyle,
    addBlock: () => {
      const look = layerStyleOf(text.doc.value, text.scene.value, MAIN_LAYER)?.look;
      const height = look ? look.size * look.lineHeight + look.padding : 120;
      const { width, height: frameHeight } = size.value;
      text.addBlock(
        freeTopPercent(
          sceneLayers.value.map((layer) => layer.box),
          height,
          size.value,
          safeZoneInsets(width, frameHeight),
        ),
      );
    },
  };
};
