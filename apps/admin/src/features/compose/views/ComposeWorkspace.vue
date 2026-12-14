<script setup lang="ts">
import { TEXT_LAYER_PATHS, type ProjectDto, type TemplateDefinition, type TextPosition } from '@vgen/shared';
import { computed } from 'vue';
import PageHeader from '@/components/common/PageHeader.vue';
import ComposeSettingsForm from '@/features/compose/components/ComposeSettingsForm.vue';
import MediaSlotsPanel from '@/features/compose/components/MediaSlotsPanel.vue';
import PresetBar from '@/features/compose/components/PresetBar.vue';
import PreviewPanel from '@/features/compose/components/PreviewPanel.vue';
import ProjectEditorHeader from '@/features/compose/components/ProjectEditorHeader.vue';
import ProjectNeighborsNav from '@/features/compose/components/ProjectNeighborsNav.vue';
import PreviewTargets from '@/features/compose/components/PreviewTargets.vue';
import TextStage from '@/features/compose/components/TextStage.vue';
import TextInspector from '@/features/compose/components/text-inspector/TextInspector.vue';
import { useComposeScreen } from '@/features/compose/composables/useComposeScreen';
import ComposeMediaPicker from './ComposeMediaPicker.vue';
import ComposeProduct from './ComposeProduct.vue';

/**
 * The editor itself, shared by the quick flow (the template's browser draft) and projects.
 * Built once per template / project: parents key it, so its props are read at setup only.
 */
const props = defineProps<{
  template: TemplateDefinition;
  /** Null: the quick flow. */
  project: ProjectDto | null;
}>();

const screen = useComposeScreen(props.template, props.project);
const text = screen.textLayers;
const stage = screen.textStage;
/** A corner drag scales the text too (the selected layer's size). */
const onResize = (id: string, patch: Partial<TextPosition>, size: number | null): void => {
  text.patchPosition(id, patch);
  if (size !== null) text.patchLook({ size });
};

/** The scene being edited, highlighted in the scenes' settings. */
const activeItems = computed(() =>
  text.enabled ? { [TEXT_LAYER_PATHS.scenes]: text.scene.value } : undefined,
);
</script>

<template>
  <ProjectEditorHeader
    v-if="screen.project"
    :name="screen.project.name.value"
    :template-name="screen.template.name"
    :status="screen.project.status.value"
    :saving="screen.project.saving.value"
    :failed="screen.project.failed.value"
    :removing="screen.project.removing.value"
    @rename="screen.project.rename"
    @retry="screen.project.retry"
    @remove="screen.project.remove"
  />
  <PageHeader v-else :title="screen.template.name" :description="screen.template.description" />
  <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
    <div class="grid grid-cols-1 gap-4">
      <MediaSlotsPanel
        :slots="screen.media.slots.value"
        :actions="screen.media.actions.value"
        :warnings="screen.media.warnings.value"
        @upload="screen.media.upload"
        @clear="screen.media.clear"
        @browse="screen.picker.openFor"
        @remove="screen.media.removeAt"
        @replace="screen.picker.openForReplace"
        @move="screen.media.move"
        @sort="screen.media.sortByName"
        @swap="screen.media.swapInGroup"
        @action="screen.media.runAction"
      />
      <PresetBar
        :presets="screen.presets.presets.value"
        :selected-id="screen.presets.selectedId.value"
        :modified="screen.presets.modified.value"
        :busy="screen.presets.busy.value || screen.saveAsProject.saving.value"
        :can-save-project="screen.project === null"
        @select="screen.presets.select"
        @save="screen.presets.saveAsNew"
        @update="screen.presets.updateSelected"
        @save-project="screen.saveAsProject.save"
      />
      <ComposeProduct v-if="screen.product.enabled" :product="screen.product" />
      <ComposeSettingsForm
        v-model:track-id="screen.music.trackId.value"
        v-model:start-sec="screen.music.startSec.value"
        v-model:collapsed="screen.collapsedSections.value"
        :sections="screen.sections.value"
        :slot-items="screen.slotItems.value"
        :active-items="activeItems"
        :music="screen.music.view.value"
        :video-sources="screen.videoSources.value"
        :images="screen.settingsImages.value"
        :highlight="screen.settingsJump.highlight.value"
        @select-item="screen.showItem"
        @browse-image="screen.picker.openForField"
        @reset="screen.resetSettings"
      >
        <template #text-style>
          <TextInspector
            v-if="text.inspector.value"
            :view="text.inspector.value"
            :everywhere="text.everywhere.value"
            @select="text.pick"
            @scene="text.showScene"
            @add-block="stage.addBlock"
            @remove-block="text.removeBlock"
            @text="(value) => text.setText(text.inspector.value?.layerId ?? 'main', value)"
            @look="text.patchLook"
            @scrim="text.setScrim"
            @everywhere="text.setEverywhere"
            @same-position="text.samePositionEverywhere"
            @preset="text.applyPreset"
            @accent="text.setAccent"
          />
        </template>
      </ComposeSettingsForm>
    </div>
    <!-- Sticky with the preview: Prev / Next stay at hand while the settings scroll. -->
    <div class="grid grid-cols-1 gap-2 lg:sticky lg:top-4">
      <ProjectNeighborsNav
        v-if="screen.project?.neighbors.value"
        :neighbors="screen.project.neighbors.value"
      />
      <PreviewPanel
        v-model:quality="screen.quality.value"
        v-model:scale="screen.scale.value"
        v-model:safe-zones="screen.safeZones.value"
        :adapter="screen.player.value"
        :player-unavailable="screen.playerUnavailable.value"
        :input="screen.preview.value"
        :poster="screen.poster.value"
        :summary="screen.summary.value"
        :generating="screen.generating.value"
        @generate="screen.generate"
        @player="(handle) => (screen.playerHandle.value = handle)"
      >
        <template #stage>
          <TextStage
            v-if="text.enabled"
            :width="screen.summary.value.width"
            :height="screen.summary.value.height"
            :layers="stage.layers.value"
            :ratio="stage.ratio.value"
            :playing="stage.playing.value"
            :doc="text.doc.value"
            :scene="text.scene.value"
            :selected="text.selected.value"
            :editing="text.editing.value"
            :editor-style="stage.editorStyle.value"
            :overflow="stage.overflow.value"
            :can-undo="text.canUndo.value"
            :can-redo="text.canRedo.value"
            :can-add-block="text.inspector.value?.canAddBlock ?? false"
            @frame="(element) => (stage.frame.value = element)"
            @select="text.select"
            @edit="(id) => (text.editing.value = id)"
            @move="text.patchPosition"
            @resize="onResize"
            @text="text.setText"
            @add-block="stage.addBlock"
            @undo="text.undo"
            @redo="text.redo"
          />
          <PreviewTargets
            v-else
            :hovered="screen.previewTargets.hovered.value"
            @root="(element) => (screen.previewTargets.root.value = element)"
            @hold="screen.previewTargets.hold"
            @edit="screen.settingsJump.jumpTo"
          />
        </template>
      </PreviewPanel>
    </div>
  </div>
  <ComposeMediaPicker :picker="screen.picker" />
</template>
