import { useEventListener } from '@vueuse/core';
import {
  addTextBlock,
  ALL_FONTS,
  applyLookPreset,
  BRAND_LAYER,
  CTA_LAYER,
  EMPTY_SCENE_OVERLAY,
  isTextBlockId,
  layerStyleOf,
  layerTextOf,
  LOOK_PRESET_IDS,
  lookPresetOf,
  MAIN_LAYER,
  MAX_TEXT_BLOCKS,
  newTextBlockId,
  patchLayerLook,
  patchLayerPosition,
  removeTextBlock,
  replaceAccentColor,
  samePositionEverywhere,
  sceneOverlaySchema,
  setLayerText,
  setSceneScrim,
  TEXT_LAYER_PATHS,
  type LookPresetId,
  type PlayerHandle,
  type SceneTextEntry,
  type TemplateDefinition,
  type TextLayersDocument,
  type TextLook,
  type TextPosition,
  type TextStyleSettings,
} from '@vgen/shared';
import { computed, ref, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef } from 'vue';
import { slotIds } from '@/lib/slot-items';
import { widgetAt } from '@/lib/schema-form';
import { isTextEntry } from '@/lib/text-stage';
import { cloneJson, valueAtPath } from '@/lib/utils';
import { useUiStore } from '@/stores/ui';
import type { DraftMedia } from '@/stores/compose-draft';
import type { TextInspectorView, TextLayerTab } from '@/features/compose/types';
import type { SettingsValues } from './useComposeForm';

/** Edits closer together than this are one undo step (typing, dragging). */
const COALESCE_MS = 600;
const HISTORY_LIMIT = 80;
const CYRILLIC = /[Ѐ-ӿ]/;

export interface TextLayersDeps {
  readonly template: TemplateDefinition;
  /** JSON Schema of the settings: whether the template has text layers. */
  readonly schema: Readonly<Record<string, unknown>>;
  readonly values: Readonly<SettingsValues>;
  readonly setFieldValue: (path: string, value: unknown) => void;
  readonly media: ComputedRef<DraftMedia>;
  /** The preview player, to show a scene. */
  readonly player: ShallowRef<PlayerHandle | null>;
  /** The frame that shows scene `index` settled (`TemplateDefinition.itemFrame`), if any. */
  readonly frameOfScene: (index: number) => number | null;
}

export interface TextLayersState {
  /** False for templates without text layers: nothing else here is used. */
  readonly enabled: boolean;
  readonly doc: ComputedRef<TextLayersDocument>;
  /** The scene being edited. */
  readonly scene: Readonly<Ref<number>>;
  /** The selected layer of that scene (null: none). */
  readonly selected: Readonly<Ref<string | null>>;
  /** The layer whose words are being typed on the frame. */
  readonly editing: Ref<string | null>;
  readonly inspector: ComputedRef<TextInspectorView | null>;
  readonly canUndo: ComputedRef<boolean>;
  readonly canRedo: ComputedRef<boolean>;
  /** Whether the main text's style changes in every scene. */
  readonly everywhere: ComputedRef<boolean>;
  readonly setEverywhere: (value: boolean) => void;
  readonly select: (scene: number, id: string | null) => void;
  /** Selects a layer of the edited scene from the inspector and shows that scene settled. */
  readonly pick: (id: string) => void;
  /** Makes `index` the edited scene and shows it in the player. */
  readonly showScene: (index: number) => void;
  readonly setText: (id: string, text: string) => void;
  readonly patchLook: (patch: Partial<TextLook>) => void;
  readonly patchPosition: (id: string, patch: Partial<TextPosition>) => void;
  /** Adds a block like the selected layer with its top at `topPercent`; selects it for typing. */
  readonly addBlock: (topPercent: number) => void;
  readonly removeBlock: (id: string) => void;
  readonly setScrim: (scrim: number) => void;
  readonly samePositionEverywhere: () => void;
  readonly applyPreset: (id: LookPresetId) => void;
  readonly setAccent: (color: string) => void;
  readonly undo: () => void;
  readonly redo: () => void;
}

const sceneEntry = (raw: unknown): SceneTextEntry & Record<string, unknown> => {
  const entry = (raw ?? {}) as Record<string, unknown>;
  const overlay = sceneOverlaySchema.safeParse(entry['overlay'] ?? {});
  return {
    ...entry,
    text: typeof entry['text'] === 'string' ? entry['text'] : '',
    overlay: overlay.success ? overlay.data : EMPTY_SCENE_OVERLAY,
  };
};

const fieldText = (values: unknown, path: string): string => {
  const value = valueAtPath(values, `${path}.value`);
  return typeof value === 'string' ? value : '';
};

/**
 * The on-frame text editor of templates with text layers (`TEXT_LAYER_PATHS`): the document is
 * read from the form values and every edit writes back the parts it changed, so presets, drafts
 * and projects keep working as they are. Undo / redo cover the editor's own edits.
 */
export const useTextLayers = (deps: TextLayersDeps): TextLayersState => {
  const { template, schema, values, setFieldValue } = deps;
  const enabled = widgetAt(schema, TEXT_LAYER_PATHS.style) === 'text-style';
  const slotKey = template.mediaSlots.find((slot) => slot.items?.field === TEXT_LAYER_PATHS.scenes)?.key;
  const ui = useUiStore();

  const sceneCount = computed(() =>
    Math.max(1, slotKey === undefined ? 1 : slotIds(deps.media.value[slotKey]).length),
  );
  const doc = computed<TextLayersDocument>(() => {
    const raw = valueAtPath(values, TEXT_LAYER_PATHS.scenes);
    const entries = Array.isArray(raw) ? raw : [];
    return {
      style: valueAtPath(values, TEXT_LAYER_PATHS.style) as TextStyleSettings,
      scenes: Array.from({ length: sceneCount.value }, (_, index) => sceneEntry(entries[index])),
      cta: fieldText(values, TEXT_LAYER_PATHS.cta),
      brand: fieldText(values, TEXT_LAYER_PATHS.brand),
    };
  });

  const scene = ref(0);
  const selected = ref<string | null>(null);
  const editing = ref<string | null>(null);
  const activeScene = computed(() => Math.min(scene.value, sceneCount.value - 1));

  // Undo history: whole documents (small), the newest last.
  const past = shallowRef<readonly TextLayersDocument[]>([]);
  const future = shallowRef<readonly TextLayersDocument[]>([]);
  let lastEdit = 0;

  const write = (next: TextLayersDocument, previous: TextLayersDocument): void => {
    if (next.style !== previous.style) setFieldValue(TEXT_LAYER_PATHS.style, cloneJson(next.style));
    if (next.scenes.some((entry, index) => entry !== previous.scenes[index])) {
      // Only the text side of each entry: the rest (a clip's fragment, a photo's length) is the
      // form's, as it is now; an undo step must not bring an old fragment back.
      const raw = valueAtPath(values, TEXT_LAYER_PATHS.scenes);
      const entries: readonly unknown[] = Array.isArray(raw) ? raw : [];
      const scenes = previous.scenes.map((current, index) => {
        const entry = next.scenes[index] ?? current;
        const stored = entries[index];
        return {
          ...(typeof stored === 'object' && stored !== null ? stored : {}),
          text: entry.text,
          overlay: entry.overlay,
        };
      });
      setFieldValue(TEXT_LAYER_PATHS.scenes, cloneJson(scenes));
    }
    for (const key of ['cta', 'brand'] as const) {
      if (next[key] === previous[key]) continue;
      setFieldValue(`${TEXT_LAYER_PATHS[key]}.value`, next[key]);
      // Typing a call to action shows it.
      if (next[key].trim() !== '') setFieldValue(`${TEXT_LAYER_PATHS[key]}.enabled`, true);
    }
  };

  /**
   * Applies an edit; quick successive edits (typing, dragging) share one undo step, an edit that
   * is `ownStep` (adding a block, a ready-made look) always gets its own.
   */
  const edit = (
    change: (current: TextLayersDocument) => TextLayersDocument | null,
    ownStep = false,
  ): void => {
    const current = doc.value;
    const next = change(current);
    if (!next || next === current) return;
    const now = Date.now();
    if (ownStep || now - lastEdit > COALESCE_MS) {
      past.value = [...past.value.slice(-(HISTORY_LIMIT - 1)), current];
      future.value = [];
    }
    lastEdit = ownStep ? 0 : now;
    write(next, current);
  };

  const restore = (
    from: Ref<readonly TextLayersDocument[]>,
    to: Ref<readonly TextLayersDocument[]>,
  ): void => {
    const target = from.value.at(-1);
    if (!target) return;
    from.value = from.value.slice(0, -1);
    to.value = [...to.value, doc.value];
    lastEdit = 0;
    write(target, doc.value);
    if (selected.value !== null && layerStyleOf(target, activeScene.value, selected.value) === null) {
      selected.value = MAIN_LAYER;
    }
  };
  const undo = (): void => {
    restore(past, future);
  };
  const redo = (): void => {
    restore(future, past);
  };

  const showScene = (index: number): void => {
    scene.value = Math.max(0, Math.min(index, sceneCount.value - 1));
    const frame = deps.frameOfScene(scene.value);
    if (frame !== null) {
      deps.player.value?.pause();
      deps.player.value?.seekTo(frame);
    }
  };

  const select = (index: number, id: string | null): void => {
    if (id !== editing.value) editing.value = null;
    scene.value = Math.max(0, Math.min(index, sceneCount.value - 1));
    selected.value = id;
    // The call to action shows on the last scene only.
    if (id === CTA_LAYER && scene.value !== sceneCount.value - 1) showScene(sceneCount.value - 1);
  };

  const selectedLayer = (): string => selected.value ?? MAIN_LAYER;
  const everywhere = computed(() => ui.textStyleEverywhere);

  const inspector = computed<TextInspectorView | null>(() => {
    if (!enabled) return null;
    const current = doc.value;
    const index = activeScene.value;
    const id = selectedLayer();
    const style = layerStyleOf(current, index, id) ?? layerStyleOf(current, index, MAIN_LAYER);
    if (!style) return null;
    const blocks = current.scenes[index]?.overlay.blocks ?? [];
    const tabs: TextLayerTab[] = [
      { id: MAIN_LAYER, label: blocks.length > 0 ? 'Text 1' : 'Text' },
      ...blocks.map((block, order) => ({ id: block.id, label: `Text ${String(order + 2)}` })),
      { id: CTA_LAYER, label: 'Call to action' },
      { id: BRAND_LAYER, label: 'Brand' },
    ];
    const text = layerTextOf(current, index, id);
    const font = ALL_FONTS.find((candidate) => candidate.id === style.look.font);
    return {
      scene: index,
      sceneCount: sceneCount.value,
      tabs,
      layerId: id,
      look: style.look,
      text,
      textEditable: id === MAIN_LAYER || isTextBlockId(id),
      isBlock: isTextBlockId(id),
      canAddBlock: blocks.length < MAX_TEXT_BLOCKS,
      scrim: current.scenes[index]?.overlay.scrim ?? current.style.scrim,
      preset: lookPresetOf(current, LOOK_PRESET_IDS),
      accent: current.style.main.look.accentColor,
      missingGlyphs: font !== undefined && !font.cyrillic && CYRILLIC.test(text),
      note:
        id === CTA_LAYER
          ? 'Shows on the last scene only.'
          : id === BRAND_LAYER
            ? 'Shows on every scene, in the same place.'
            : null,
    };
  });

  const scenePosition = (id: string): TextPosition | null =>
    layerStyleOf(doc.value, activeScene.value, id)?.position ?? null;

  if (enabled && slotKey !== undefined) {
    // History steps are whole scene lists: once the scenes' files change (added, removed,
    // moved), an older step would land on the wrong files.
    watch(
      () => slotIds(deps.media.value[slotKey]).join('\n'),
      () => {
        past.value = [];
        future.value = [];
        lastEdit = 0;
      },
    );
  }
  if (enabled) {
    // A scene's text fades in: open the editor on a frame where it is settled (and pickable).
    watch(deps.player, (handle) => {
      if (handle) showScene(scene.value);
    });
    useEventListener(window, 'keydown', (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return;
      if (isTextEntry(event.target)) return;
      if (past.value.length === 0 && future.value.length === 0) return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    });
  }

  return {
    enabled,
    doc,
    scene: activeScene,
    selected,
    editing,
    inspector,
    canUndo: computed(() => past.value.length > 0),
    canRedo: computed(() => future.value.length > 0),
    everywhere,
    setEverywhere: (value) => {
      ui.setTextStyleEverywhere(value);
    },
    select,
    pick: (id) => {
      select(activeScene.value, id);
      showScene(activeScene.value);
    },
    showScene,
    setText: (id, text) => {
      edit((current) => setLayerText(current, activeScene.value, id, text));
    },
    patchLook: (patch) => {
      edit((current) => patchLayerLook(current, activeScene.value, selectedLayer(), patch, everywhere.value));
    },
    patchPosition: (id, patch) => {
      if (!scenePosition(id)) return;
      edit((current) => patchLayerPosition(current, activeScene.value, id, patch));
    },
    addBlock: (topPercent) => {
      const like = selected.value !== null && isTextBlockId(selected.value) ? selected.value : MAIN_LAYER;
      const main = scenePosition(MAIN_LAYER);
      const id = newTextBlockId();
      showScene(activeScene.value);
      edit(
        (current) =>
          addTextBlock(current, activeScene.value, {
            id,
            text: 'New text',
            like,
            position: { x: main?.x ?? 10, y: topPercent, w: main?.w ?? 80, anchor: 'top' },
          }),
        true,
      );
      selected.value = id;
      editing.value = id;
    },
    removeBlock: (id) => {
      edit((current) => removeTextBlock(current, activeScene.value, id), true);
      selected.value = MAIN_LAYER;
      editing.value = null;
    },
    setScrim: (scrim) => {
      edit((current) => setSceneScrim(current, activeScene.value, scrim, everywhere.value));
    },
    samePositionEverywhere: () => {
      edit((current) => samePositionEverywhere(current, activeScene.value), true);
    },
    applyPreset: (id) => {
      edit((current) => applyLookPreset(current, id), true);
    },
    setAccent: (color) => {
      edit((current) => replaceAccentColor(current, current.style.main.look.accentColor, color));
    },
    undo,
    redo,
  };
};
