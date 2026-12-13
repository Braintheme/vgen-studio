<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue';
import MediaLibraryGrid from '@/components/common/MediaLibraryGrid.vue';
import MediaPreviewDialog from '@/components/common/MediaPreviewDialog.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import StockBrowser from '@/components/common/stock/StockBrowser.vue';
import StockPreviewDialog from '@/components/common/stock/StockPreviewDialog.vue';
import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/format';
import MediaCleanupDialog from '@/features/media/components/MediaCleanupDialog.vue';
import MediaGroupHeader from '@/features/media/components/MediaGroupHeader.vue';
import MediaGroupsGrid from '@/features/media/components/MediaGroupsGrid.vue';
import MediaPaging from '@/features/media/components/MediaPaging.vue';
import MediaLibraryToolbar from '@/features/media/components/MediaLibraryToolbar.vue';
import MediaStockDialog from '@/features/media/components/MediaStockDialog.vue';
import MediaSelectionBar from '@/features/media/components/MediaSelectionBar.vue';
import MediaUploadButton from '@/features/media/components/MediaUploadButton.vue';
import { useMediaCleanup } from '@/features/media/composables/useMediaCleanup';
import { useMediaGroups } from '@/features/media/composables/useMediaGroups';
import { useMediaLibrary } from '@/features/media/composables/useMediaLibrary';
import { useMediaStock } from '@/features/media/composables/useMediaStock';
import { STOCK_SOURCES } from '@/lib/stock';
import { useMediaUpload } from '@/features/media/composables/useMediaUpload';

const library = useMediaLibrary();
const {
  kind,
  groupId,
  showsGroupCards,
  sort,
  paging,
  page,
  pageCount,
  tiles,
  hasMore,
  countLabel,
  isLoadingMore,
  totalLabel,
  isLoading,
  error,
  retry,
  selection,
  preview,
  previewItem,
} = library;
const cleanup = useMediaCleanup(library);
const { cleanupOpen, cleanupDays, cleanupPreview, cleanupBusy, deleting } = cleanup;
const groups = useMediaGroups(library);
const {
  groups: groupList,
  active: activeGroup,
  busy: groupBusy,
  loading: groupsLoading,
  countLabel: groupsLabel,
} = groups;
const uploader = useMediaUpload(library);
const stockDialog = useMediaStock();
const { browser: stock, source: stockSource } = stockDialog;
</script>

<template>
  <PageHeader
    title="Media"
    description="Every uploaded photo and video. Group files (e.g. a preset's settings screenshots) to add them to a project in one go."
  >
    <template #actions>
      <Button
        v-for="source in STOCK_SOURCES"
        :key="source.id"
        variant="outline"
        @click="stockDialog.openFor(source.id)"
        >{{ source.label }}</Button
      >
      <MediaUploadButton :progress="uploader.progress.value" @files="uploader.upload" />
    </template>
  </PageHeader>

  <MediaLibraryToolbar
    v-model:kind="kind"
    v-model:sort="sort"
    v-model:taken="library.taken.value"
    :taken-days="showsGroupCards ? null : library.takenDays.value"
    :total-label="showsGroupCards ? groupsLabel : totalLabel"
    @cleanup="cleanup.openCleanup"
  />

  <MediaGroupHeader
    v-if="activeGroup"
    :group="activeGroup"
    :upload-progress="uploader.progress.value"
    @back="groupId = null"
    @upload="(files) => activeGroup && uploader.uploadTo(activeGroup, files)"
    @rename="groups.rename"
    @remove="groups.remove"
  />

  <ErrorState
    v-if="error"
    title="Could not load the media library"
    :message="error.message"
    :retrying="false"
    @retry="retry"
  />

  <MediaGroupsGrid
    v-if="showsGroupCards"
    :groups="groupList"
    :loading="groupsLoading"
    @open="(group) => (groupId = group.id)"
    @rename="groups.rename"
    @remove="groups.remove"
  />

  <MediaLibraryGrid
    v-else
    :tiles="tiles"
    :loading="isLoading"
    empty-title="No uploads"
    empty-description="Photos and videos you upload here or in a template show up here."
    @toggle="library.toggle"
    @open="preview.open"
  />

  <MediaPreviewDialog
    :item="previewItem"
    :can-previous="preview.canPrevious.value"
    :can-next="preview.canNext.value"
    :trim="null"
    :fragment="null"
    :single="false"
    :full="false"
    @close="preview.close"
    @step="preview.step"
    @select="(id) => library.toggle(id)"
    @add="(id) => library.toggle(id)"
  />

  <MediaPaging
    v-if="!showsGroupCards && library.total.value > 0"
    v-model:page="page"
    :paging="paging"
    :page-count="pageCount"
    :has-more="hasMore"
    :loading-more="isLoadingMore"
    :count-label="countLabel"
    @load-more="library.loadMore"
    @to-latest="library.toLatest"
  />

  <MediaSelectionBar
    v-if="selection.count > 0"
    :count="selection.count"
    :size-label="formatBytes(selection.bytes)"
    :deleting="deleting"
    :groups="groupList"
    :active-group="activeGroup"
    :group-busy="groupBusy"
    @remove="cleanup.deleteSelected"
    @select-page="library.selectPage"
    @clear="library.clearSelection"
    @create-group="groups.createFromSelection"
    @add-to-group="groups.addSelectionTo"
    @remove-from-group="groups.removeSelectionFromActive"
  />

  <MediaCleanupDialog
    v-model:open="cleanupOpen"
    v-model:days="cleanupDays"
    :preview="cleanupPreview"
    :busy="cleanupBusy"
    @check="cleanup.checkCleanup"
    @confirm="cleanup.runCleanup"
  />

  <MediaStockDialog v-model:open="stockDialog.open.value" :source-label="stockSource?.label ?? ''">
    <StockBrowser
      v-model:type="stock.type.value"
      v-model:search="stock.search.value"
      v-model:orientation="stock.orientation.value"
      v-model:page="stock.page.value"
      :configured="stock.configured.value"
      :source-label="stockSource?.label ?? ''"
      :credit="stockSource?.credit ?? ''"
      :types="stock.types.value"
      :tiles="stock.tiles.value"
      :loading="stock.loading.value"
      :loading-more="stock.loadingMore.value"
      :error="stock.error.value?.message ?? null"
      :total="stock.total.value"
      :paging="stock.paging.value"
      :page-count="stock.pageCount.value"
      :has-more="stock.hasMore.value"
      :selectable="false"
      @preview="stock.openPreview"
      @trim="(tile) => stock.openPreview(tile, 'fragment')"
      @add="(tile) => stockDialog.add(tile)"
      @load-more="stock.loadMore"
      @to-latest="stock.toLatest"
    />
  </MediaStockDialog>
  <StockPreviewDialog
    v-model:mode="stock.previewMode.value"
    :tile="stock.preview.value"
    :can-previous="stock.canPrevious.value"
    :can-next="stock.canNext.value"
    :source-label="stockSource?.label ?? ''"
    :selectable="false"
    @close="stock.closePreview"
    @step="stock.step"
    @add="(tile, fragment) => stockDialog.add(tile, fragment ?? undefined)"
  />
</template>
