import { watchDebounced } from '@vueuse/core';
import type { PlayerHandle, ProjectDto, QualityPreset, StillScale, TemplateDefinition } from '@vgen/shared';
import { computed, shallowRef, type ComputedRef, type ShallowRef, type WritableComputedRef } from 'vue';
import { useRoute } from 'vue-router';
import { useCollapsedSections } from '@/composables/useCollapsedSections';
import { useGroupedNotice } from '@/composables/useGroupedNotice';
import { useSafeZones } from '@/composables/useSafeZones';
import { findTemplateDefinition } from '@/engines/catalog';
import type { PlayerAdapter } from '@/engines/players';
import { visibleSections, type FormSectionSpec } from '@/lib/schema-form';
import { ROUTE_PARAMS } from '@/lib/routes';
import { cloneJson } from '@/lib/utils';
import { COLLAPSED_SCOPE, DRAFT_NOTICE_TITLE, FIELD_SLOT_PREFIX } from '@/features/compose/constants';
import type {
  OutputSummary,
  PosterPreviewView,
  SettingsImageView,
  SlotItemsView,
  VideoRangeSource,
} from '@/features/compose/types';
import { useComposeDraft } from './useComposeDraft';
import { useProjectDraft, type ProjectSession } from './useProjectDraft';
import { useComposeForm } from './useComposeForm';
import { useComposeMusic, type ComposeMusicState } from './useComposeMusic';
import { useComposePresets, type ComposePresetsState } from './useComposePresets';
import { useComposePreview } from './useComposePreview';
import { useComposeProduct, type ComposeProductState } from './useComposeProduct';
import { useComposeVideoRanges } from './useComposeVideoRanges';
import { usePreviewTargets, type PreviewTargetsState } from './usePreviewTargets';
import { useSettingsJump, type SettingsJumpState } from './useSettingsJump';
import { useGenerateRender } from './useGenerateRender';
import { useMediaPicker, type MediaPickerState } from './useMediaPicker';
import { useMediaSlots, type MediaSlotsState } from './useMediaSlots';
import { usePlayerAdapter } from './usePlayerAdapter';
import { usePosterPreview } from './usePosterPreview';
import { useSaveAsProject, type SaveAsProjectState } from './useSaveAsProject';
import { useSettingsImages } from './useSettingsImages';
import { useSlotItemViews, useSlotItems } from './useSlotItems';
import { useTextLayers, type TextLayersState } from './useTextLayers';
import { useTextStage, type TextStageState } from './useTextStage';
import { useValidSettings } from './useValidSettings';

export interface ComposeScreenReady {
  readonly status: 'ready';
  readonly template: TemplateDefinition;
  /** Form sections for the current values (groups of unused options are hidden). */
  readonly sections: ComputedRef<readonly FormSectionSpec[]>;
  /** A section's "Reset": its settings back to the template defaults. */
  readonly resetSettings: (paths: readonly string[]) => void;
  /** Folded form sections, remembered per template. */
  readonly collapsedSections: WritableComputedRef<readonly string[]>;
  readonly media: Omit<MediaSlotsState, 'validate' | 'assets'>;
  /** The media dialog of photo / video slots (library, upload). */
  readonly picker: MediaPickerState;
  readonly presets: ComposePresetsState;
  /** The product the video is made for (`enabled` false for templates without one). */
  readonly product: ComposeProductState;
  readonly music: Omit<ComposeMusicState, 'previewAudio'>;
  /** Files of list slots with item settings, by the path of their settings array. */
  readonly slotItems: ComputedRef<Readonly<Record<string, SlotItemsView>>>;
  /** The video each `video-range` field trims, by field path. */
  readonly videoSources: ComputedRef<Readonly<Record<string, VideoRangeSource | null>>>;
  /** Library images chosen in settings (`image-asset`), by asset id. */
  readonly settingsImages: ComputedRef<Readonly<Record<string, SettingsImageView>>>;
  readonly player: ShallowRef<PlayerAdapter<HTMLElement> | null>;
  /** The mounted preview player (null until it is), set by the preview panel. */
  readonly playerHandle: ShallowRef<PlayerHandle | null>;
  /** Shows item `index` of the list slot whose settings are at `field` (e.g. a scene). */
  readonly showItem: (field: string, index: number) => void;
  /** The on-frame text editor (`enabled` false for templates without text layers). */
  readonly textLayers: TextLayersState;
  /** The frame side of the text editor (only used when `textLayers.enabled`). */
  readonly textStage: TextStageState;
  /** Parts of the preview frame that open their settings (templates without text layers). */
  readonly previewTargets: PreviewTargetsState;
  /** Opens a form section from the preview and highlights it. */
  readonly settingsJump: SettingsJumpState;
  readonly playerUnavailable: ShallowRef<boolean>;
  readonly preview: ReturnType<typeof useComposePreview>['input'];
  readonly summary: ComputedRef<OutputSummary>;
  readonly poster: ComputedRef<PosterPreviewView>;
  readonly quality: WritableComputedRef<QualityPreset>;
  /** Image templates: slide size (1× / 2×). */
  readonly scale: WritableComputedRef<StillScale>;
  /** Whether the preview shows the safe zones (one switch for every template). */
  readonly safeZones: WritableComputedRef<boolean>;
  readonly generate: () => Promise<void>;
  readonly generating: ComputedRef<boolean>;
  /** The project being edited; null in the quick flow (the template's browser draft). */
  readonly project: ProjectSession | null;
  /** Quick flow: keeps the current edit as a project. */
  readonly saveAsProject: SaveAsProjectState;
}

export interface ComposeScreenMissing {
  readonly status: 'missing';
  readonly templateId: string;
}

export type ComposeTarget =
  { readonly status: 'ready'; readonly template: TemplateDefinition } | ComposeScreenMissing;

/** The quick flow's template, from `/compose/:templateId`. */
export const useComposeTarget = (): ComposeTarget => {
  const route = useRoute();
  const raw = route.params[ROUTE_PARAMS.templateId];
  const templateId = (Array.isArray(raw) ? raw[0] : raw) ?? '';
  const template = findTemplateDefinition(templateId);
  return template ? { status: 'ready', template } : { status: 'missing', templateId };
};

/**
 * The editor, built entirely from the template definition: draft, schema form, media slots,
 * live preview and generation. The draft is the template's browser draft, or `project`.
 */
export const useComposeScreen = (
  template: TemplateDefinition,
  project: ProjectDto | null,
): ComposeScreenReady => {
  // Everything fixed automatically in a stored draft is listed in one toast.
  const reportDraftFix = useGroupedNotice(DRAFT_NOTICE_TITLE);
  const projectDraft = project ? useProjectDraft(template, project, reportDraftFix) : null;
  const draft = projectDraft ?? useComposeDraft(template, reportDraftFix);
  const form = useComposeForm(template, draft.initialSettings);
  watchDebounced(
    () => form.values,
    (values) => {
      draft.saveSettings(cloneJson(values));
    },
    { debounce: draft.settingsDebounceMs, deep: true },
  );

  const settings = useValidSettings(template, form.values);
  const presets = useComposePresets({
    template,
    values: form.values,
    settings,
    replaceValues: form.replaceValues,
    presetId: draft.presetId,
    isFresh: draft.isFresh,
  });
  // Templates may derive the length from their content (e.g. a clip plus screenshots).
  const videoSec = computed(() => {
    const metadata = template.resolveMetadata({ ...settings.value, media: draft.media.value });
    return metadata.durationInFrames / metadata.fps;
  });
  const { previewAudio, ...music } = useComposeMusic({
    values: form.values,
    videoSec,
    setFieldValue: form.setFieldValue,
    report: reportDraftFix,
  });
  // Every change of the files also moves list slots' item settings (`MediaSlot.items`).
  const setMedia = useSlotItems({
    template,
    media: draft.media,
    setMedia: draft.setMedia,
    values: form.values,
    setFieldValue: form.setFieldValue,
  });
  const {
    validate: validateMedia,
    assets,
    ...media
  } = useMediaSlots(template, draft.media, setMedia, reportDraftFix, settings);
  const videoRanges = useComposeVideoRanges({
    template,
    sections: form.sections,
    schema: form.schema,
    values: form.values,
    setFieldValue: form.setFieldValue,
    media: draft.media,
    assets,
  });
  // The dialog also picks settings images (`image-asset`): `field:<path>` sets that field. Parts
  // chosen in its preview become the videos' fragments.
  const picker = useMediaPicker(
    template,
    draft.media,
    (key, ids, fragments, replaceIndex) => {
      if (key.startsWith(FIELD_SLOT_PREFIX)) {
        form.setFieldValue(key.slice(FIELD_SLOT_PREFIX.length), ids[0] ?? null);
        return;
      }
      videoRanges.prefill(key, fragments);
      const [first] = ids;
      if (replaceIndex !== null && first !== undefined) media.replaceAt(key, replaceIndex, first);
      else media.pick(key, ids);
    },
    videoRanges.trimOf,
  );
  const settingsImages = useSettingsImages(template, settings, draft.media);
  const preview = useComposePreview({
    template,
    settings,
    media: draft.media,
    assets,
    music: previewAudio,
    tracks: music.tracks,
  });
  const player = usePlayerAdapter(template.engine);
  const playerHandle = shallowRef<PlayerHandle | null>(null);
  const itemFrame = (slotKey: string, index: number): number | null =>
    template.itemFrame?.({ ...settings.value, media: draft.media.value }, slotKey, index) ?? null;
  const scenesSlot = template.mediaSlots.find((slot) => slot.items !== undefined);
  const textLayers = useTextLayers({
    template,
    schema: form.schema,
    values: form.values,
    setFieldValue: form.setFieldValue,
    media: draft.media,
    player: playerHandle,
    frameOfScene: (index) => (scenesSlot ? itemFrame(scenesSlot.key, index) : null),
  });
  const showItem = (field: string, index: number): void => {
    const slot = template.mediaSlots.find((candidate) => candidate.items?.field === field);
    if (!slot) return;
    if (textLayers.enabled && slot === scenesSlot) {
      textLayers.showScene(index);
      return;
    }
    const frame = itemFrame(slot.key, index);
    if (frame === null) return;
    playerHandle.value?.pause();
    playerHandle.value?.seekTo(frame);
  };
  const textStage = useTextStage({
    text: textLayers,
    player: playerHandle,
    size: computed(() => ({ width: preview.summary.value.width, height: preview.summary.value.height })),
  });
  const poster = usePosterPreview({ template, input: preview.input, enabled: player.unavailable });
  const generation = useGenerateRender({
    template,
    validateSettings: form.validate,
    validateMedia,
    media: draft.media,
    quality: draft.quality,
    scale: draft.scale,
    presetId: draft.presetId,
    projectId: project?.id ?? null,
    beforeQueue: draft.flush,
  });

  const sections = computed(() => visibleSections(form.sections, form.values));
  const collapsedSections = useCollapsedSections(`${COLLAPSED_SCOPE}:${template.id}`);
  const sectionTitles = computed(() =>
    Object.fromEntries(sections.value.map((section) => [section.id, section.title])),
  );
  const previewTargets = usePreviewTargets(
    () => sectionTitles.value,
    () => !textLayers.enabled,
  );

  return {
    status: 'ready',
    template,
    sections,
    resetSettings: form.resetPaths,
    collapsedSections,
    media,
    picker,
    presets,
    product: useComposeProduct({
      schema: form.schema,
      values: form.values,
      setFieldValue: form.setFieldValue,
    }),
    music,
    videoSources: videoRanges.sources,
    settingsImages,
    slotItems: useSlotItemViews({
      template,
      schema: form.schema,
      hidden: form.hidden,
      media: draft.media,
      assets,
    }),
    player: player.adapter,
    playerHandle,
    showItem,
    textLayers,
    textStage,
    previewTargets,
    settingsJump: useSettingsJump(collapsedSections),
    playerUnavailable: player.unavailable,
    preview: preview.input,
    summary: preview.summary,
    poster,
    quality: draft.quality,
    scale: draft.scale,
    safeZones: useSafeZones(),
    generate: generation.generate,
    generating: generation.generating,
    project: projectDraft?.session ?? null,
    saveAsProject: useSaveAsProject({
      template,
      values: form.values,
      draft,
      presetName: computed(
        () => presets.presets.value.find((preset) => preset.id === presets.selectedId.value)?.name ?? null,
      ),
    }),
  };
};
