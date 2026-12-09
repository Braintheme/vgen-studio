<script setup lang="ts">
import type { EditTargetRef } from '@vgen/shared';
import SchemaForm from '@/components/schema-form/SchemaForm.vue';
import type { FormSectionSpec } from '@/lib/schema-form';
import type {
  MusicWidgetsView,
  SettingsImageView,
  SlotItemsView,
  VideoRangeSource,
} from '@/features/compose/types';
import ColorWheelsField from './ColorWheelsField.vue';
import ImageAssetField from './ImageAssetField.vue';
import MusicNoticeAlert from './MusicNoticeAlert.vue';
import MusicRegionField from './MusicRegionField.vue';
import MusicTrackField from './MusicTrackField.vue';
import SlotItemsField from './SlotItemsField.vue';
import SoundEffectField from './SoundEffectField.vue';
import VideoRangeField from './VideoRangeField.vue';

/** The template settings form with the compose screen's custom widgets (music, video, sounds). */
defineProps<{
  sections: readonly FormSectionSpec[];
  music: MusicWidgetsView;
  /** The video each `video-range` field trims, by field path. */
  videoSources: Readonly<Record<string, VideoRangeSource | null>>;
  /** Files of list slots with item settings, by the path of their settings array. */
  slotItems: Readonly<Record<string, SlotItemsView>>;
  /** The item being edited per settings array (highlighted), if any. */
  activeItems?: Readonly<Record<string, number>>;
  /** Library images chosen in settings, by asset id. */
  images?: Readonly<Record<string, SettingsImageView>>;
  /** A section (and field) to highlight for a moment (jumped to from the preview). */
  highlight?: EditTargetRef | null;
}>();

const emit = defineEmits<{
  /** An item of a list slot was picked in its settings (e.g. to show that scene). */
  selectItem: [field: string, index: number];
  /** The media dialog for a settings image (`image-asset`). */
  browseImage: [path: string, label: string];
  /** A section's "Reset": these settings back to their defaults. */
  reset: [paths: readonly string[]];
}>();

const trackId = defineModel<string | null>('trackId', { required: true });
const startSec = defineModel<number>('startSec', { required: true });
/** Ids of the folded form sections. */
const collapsed = defineModel<readonly string[]>('collapsed', { required: true });

defineSlots<{
  /** The text inspector of templates with text layers (`text-style` widget). */
  'text-style'?: () => unknown;
}>();
</script>

<template>
  <SchemaForm
    v-model:collapsed="collapsed"
    :sections="sections"
    :highlight="highlight ?? null"
    @reset="(paths) => emit('reset', paths)"
  >
    <template #widget:music-track="{ field }">
      <MusicTrackField
        v-model="trackId"
        :label="field.label"
        :tracks="music.tracks"
        :default-track="music.defaultTrack"
        :disabled="!music.enabled"
      />
      <MusicNoticeAlert v-if="music.notice" :notice="music.notice" />
    </template>
    <template #widget:video-range="{ field }">
      <VideoRangeField :field="field" :source="videoSources[field.path] ?? null" />
    </template>
    <template #widget:slot-items="{ field }">
      <SlotItemsField
        :field="field"
        :view="slotItems[field.path] ?? null"
        :video-sources="videoSources"
        :active-index="activeItems?.[field.path] ?? null"
        @select="(index) => emit('selectItem', field.path, index)"
      />
    </template>
    <template #widget:text-style>
      <slot name="text-style" />
    </template>
    <template #widget:color-wheels="{ field }">
      <ColorWheelsField :field="field" />
    </template>
    <template #widget:image-asset="{ field }">
      <ImageAssetField
        :field="field"
        :images="images ?? {}"
        @browse="(path, label) => emit('browseImage', path, label)"
      />
    </template>
    <template #widget:sound-effect="{ field }">
      <SoundEffectField :field="field" :tracks="music.tracks" />
    </template>
    <template #widget:music-region="{ field }">
      <MusicRegionField
        v-if="music.waveform"
        v-model="startSec"
        :label="field.label"
        :source="music.waveform"
        :length-sec="music.regionSec"
        :disabled="!music.enabled"
      />
    </template>
  </SchemaForm>
</template>
