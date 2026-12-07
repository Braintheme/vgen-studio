<script setup lang="ts">
import { TEXT_LAYER_PATHS, type ProjectDto, type TemplateDefinition, type TextPosition } from '@vgen/shared';
import { computed } from 'vue';
import PageHeader from '@/components/common/PageHeader.vue';
import PixabayBrowser from '@/components/common/PixabayBrowser.vue';
import ComposeSettingsForm from '@/features/compose/components/ComposeSettingsForm.vue';
import MediaPickerDialog from '@/features/compose/components/MediaPickerDialog.vue';
import MediaSlotsPanel from '@/features/compose/components/MediaSlotsPanel.vue';
import PresetBar from '@/features/compose/components/PresetBar.vue';
import PreviewPanel from '@/features/compose/components/PreviewPanel.vue';
import ProjectEditorHeader from '@/features/compose/components/ProjectEditorHeader.vue';
import ProjectNeighborsNav from '@/features/compose/components/ProjectNeighborsNav.vue';
import TextStage from '@/features/compose/components/TextStage.vue';
import TextInspector from '@/features/compose/components/text-inspector/TextInspector.vue';
import { useComposeScreen } from '@/features/compose/composables/useComposeScreen';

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
  <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
    <div class="grid gap-4">
      <MediaSlotsPanel
        :slots="screen.media.slots.value"
        :actions="screen.media.actions.value"
        :warnings="screen.media.warnings.value"
        @upload="screen.media.upload"
        @clear="screen.media.clear"
        @browse="screen.picker.openFor"
        @remove="screen.media.removeAt"
        @move="screen.media.move"
        @sort="screen.media.sortByName"
        @swap="screen.media.swapInGroup"
        @action="screen.media.runAction"
      />
      <PresetBar
        :presets="screen.presets.presets.value"
        :selected-id="screen.presets.selectedId.value"
        :modified="screen.presets.modified.value"
        :busy="screen.presets.busy.value"
        @select="screen.presets.select"
        @save="screen.presets.saveAsNew"
        @update="screen.presets.updateSelected"
      />
      <ComposeSettingsForm
        v-model:track-id="screen.music.trackId.value"
        v-model:start-sec="screen.music.startSec.value"
        v-model:collapsed="screen.collapsedSections.value"
        :sections="screen.sections.value"
        :slot-items="screen.slotItems.value"
        :active-items="activeItems"
        :music="screen.music.view.value"
        :video-sources="screen.videoSources.value"
        @select-item="screen.showItem"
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
    <div class="grid gap-2 lg:sticky lg:top-4">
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
        <template v-if="text.enabled" #stage>
          <TextStage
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
        </template>
      </PreviewPanel>
    </div>
  </div>
  <MediaPickerDialog
    v-model:open="screen.picker.open.value"
    v-model:tab="screen.picker.tab.value"
    v-model:page="screen.picker.browser.page.value"
    v-model:kind="screen.picker.browser.kind.value"
    v-model:search="screen.picker.browser.search.value"
    v-model:month="screen.picker.browser.month.value"
    v-model:orientation="screen.picker.browser.orientation.value"
    :target="screen.picker.slot.value"
    :tiles="screen.picker.tiles.value"
    :months="screen.picker.browser.months.value"
    :paging="screen.picker.browser.paging.value"
    :page-count="screen.picker.browser.pageCount.value"
    :total="screen.picker.browser.total.value"
    :has-more="screen.picker.browser.hasMore.value"
    :loading="screen.picker.browser.isLoading.value"
    :loading-more="screen.picker.browser.isLoadingMore.value"
    :selected-count="screen.picker.selectedCount.value"
    :groups="screen.picker.groups.value"
    :group-note="screen.picker.groupNote.value"
    :upload-progress="screen.picker.uploadProgress.value"
    @toggle="screen.picker.toggle"
    @select-group="screen.picker.selectGroup"
    @load-more="screen.picker.browser.loadMore"
    @to-latest="screen.picker.browser.toLatest"
    @upload="screen.picker.upload"
    @confirm="screen.picker.confirm"
  >
    <template #pixabay>
      <PixabayBrowser
        v-model:type="screen.picker.pixabay.type.value"
        v-model:search="screen.picker.pixabay.search.value"
        v-model:orientation="screen.picker.pixabay.orientation.value"
        v-model:page="screen.picker.pixabay.page.value"
        :configured="screen.picker.pixabay.configured.value"
        :types="screen.picker.pixabay.types.value"
        :tiles="screen.picker.pixabay.tiles.value"
        :loading="screen.picker.pixabay.loading.value"
        :error="screen.picker.pixabay.error.value?.message ?? null"
        :total="screen.picker.pixabay.total.value"
        :page-count="screen.picker.pixabay.pageCount.value"
        @activate="screen.picker.pickPixabay"
      />
    </template>
  </MediaPickerDialog>
</template>
