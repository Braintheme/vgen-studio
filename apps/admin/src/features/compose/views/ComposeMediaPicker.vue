<script setup lang="ts">
import StockBrowser from '@/components/common/stock/StockBrowser.vue';
import MediaPreviewDialog from '@/components/common/MediaPreviewDialog.vue';
import StockPreviewDialog from '@/components/common/stock/StockPreviewDialog.vue';
import MediaPickerDialog from '@/features/compose/components/MediaPickerDialog.vue';
import type { MediaPickerState } from '@/features/compose/composables/useMediaPicker';
import { stockSourceOf } from '@/lib/stock';

/**
 * The editor's media dialog: the library (with a preview of each file), uploads and the stock
 * tabs (with their preview).
 */
const props = defineProps<{
  picker: MediaPickerState;
}>();

const { browser, stock, open, tab, preview } = props.picker;
</script>

<template>
  <MediaPickerDialog
    v-model:open="open"
    v-model:tab="tab"
    v-model:page="browser.page.value"
    v-model:kind="browser.kind.value"
    v-model:search="browser.search.value"
    v-model:taken="browser.taken.value"
    v-model:orientation="browser.orientation.value"
    :target="picker.slot.value"
    :tiles="picker.tiles.value"
    :taken-days="browser.takenDays.value"
    :paging="browser.paging.value"
    :page-count="browser.pageCount.value"
    :total="browser.total.value"
    :has-more="browser.hasMore.value"
    :loading="browser.isLoading.value"
    :loading-more="browser.isLoadingMore.value"
    :selected-count="picker.selectedCount.value"
    :groups="picker.groups.value"
    :open-group="picker.openGroup.value"
    :can-add-group="picker.canAddGroup.value"
    :group-note="picker.groupNote.value"
    :upload-progress="picker.uploadProgress.value"
    @toggle="picker.toggle"
    @preview="preview.open"
    @select-group="picker.selectGroup"
    @browse-group="picker.browseGroup"
    @load-more="browser.loadMore"
    @to-latest="browser.toLatest"
    @upload="picker.upload"
    @confirm="picker.confirm"
  >
    <template #stock="{ provider }">
      <StockBrowser
        v-model:type="stock.type.value"
        v-model:search="stock.search.value"
        v-model:orientation="stock.orientation.value"
        v-model:page="stock.page.value"
        :configured="stock.configured.value"
        :source-label="stockSourceOf(provider).label"
        :credit="stockSourceOf(provider).credit"
        :types="stock.types.value"
        :tiles="stock.tiles.value"
        :loading="stock.loading.value"
        :loading-more="stock.loadingMore.value"
        :error="stock.error.value?.message ?? null"
        :total="stock.total.value"
        :paging="stock.paging.value"
        :page-count="stock.pageCount.value"
        :has-more="stock.hasMore.value"
        selectable
        @preview="stock.openPreview"
        @trim="(tile) => stock.openPreview(tile, 'fragment')"
        @add="(tile) => picker.addStock(tile)"
        @toggle="picker.toggleStock"
        @load-more="stock.loadMore"
        @to-latest="stock.toLatest"
      />
      <StockPreviewDialog
        v-model:mode="stock.previewMode.value"
        :tile="stock.preview.value"
        :can-previous="stock.canPrevious.value"
        :can-next="stock.canNext.value"
        :source-label="stockSourceOf(provider).label"
        selectable
        @close="stock.closePreview"
        @step="stock.step"
        @add="(tile, fragment) => picker.addStock(tile, fragment ?? undefined)"
      />
    </template>
    <template #overlay>
      <MediaPreviewDialog
        :item="picker.previewItem.value"
        :can-previous="preview.canPrevious.value"
        :can-next="preview.canNext.value"
        :trim="picker.previewTrim.value"
        :fragment="picker.previewItem.value ? picker.fragmentOf(picker.previewItem.value.id) : null"
        :single="picker.single.value"
        :full="picker.full.value"
        @close="preview.close"
        @step="preview.step"
        @select="picker.selectFromPreview"
        @add="picker.addFromPreview"
      />
    </template>
  </MediaPickerDialog>
</template>
