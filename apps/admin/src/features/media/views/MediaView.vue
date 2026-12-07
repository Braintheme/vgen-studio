<script setup lang="ts">
import DataTablePagination from '@/components/common/DataTablePagination.vue';
import ErrorState from '@/components/common/ErrorState.vue';
import MediaLibraryGrid from '@/components/common/MediaLibraryGrid.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import PixabayBrowser from '@/components/common/PixabayBrowser.vue';
import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/format';
import MediaCleanupDialog from '@/features/media/components/MediaCleanupDialog.vue';
import MediaGroupHeader from '@/features/media/components/MediaGroupHeader.vue';
import MediaGroupsGrid from '@/features/media/components/MediaGroupsGrid.vue';
import MediaLibraryToolbar from '@/features/media/components/MediaLibraryToolbar.vue';
import MediaPixabayDialog from '@/features/media/components/MediaPixabayDialog.vue';
import MediaSelectionBar from '@/features/media/components/MediaSelectionBar.vue';
import MediaUploadButton from '@/features/media/components/MediaUploadButton.vue';
import { useMediaCleanup } from '@/features/media/composables/useMediaCleanup';
import { useMediaGroups } from '@/features/media/composables/useMediaGroups';
import { useMediaLibrary } from '@/features/media/composables/useMediaLibrary';
import { useMediaPixabay } from '@/features/media/composables/useMediaPixabay';
import { useMediaUpload } from '@/features/media/composables/useMediaUpload';

const library = useMediaLibrary();
const {
  kind,
  groupId,
  showsGroupCards,
  sort,
  page,
  pageSize,
  tiles,
  total,
  totalLabel,
  isLoading,
  error,
  retry,
  selection,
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
const { progress: uploadProgress } = uploader;
const pixabay = useMediaPixabay();
const { browser: stock } = pixabay;
</script>

<template>
  <PageHeader
    title="Media"
    description="Every uploaded photo and video. Group files (e.g. a preset's settings screenshots) to add them to a project in one go."
  >
    <template #actions>
      <Button variant="outline" @click="pixabay.open.value = true">Pixabay</Button>
      <MediaUploadButton :progress="uploadProgress" @files="uploader.upload" />
    </template>
  </PageHeader>

  <MediaLibraryToolbar
    v-model:kind="kind"
    v-model:sort="sort"
    :total-label="showsGroupCards ? groupsLabel : totalLabel"
    @cleanup="cleanup.openCleanup"
  />

  <MediaGroupHeader
    v-if="activeGroup"
    :group="activeGroup"
    @back="groupId = null"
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
  />

  <DataTablePagination
    v-if="!showsGroupCards && total > pageSize"
    v-model:page="page"
    :page-size="pageSize"
    :total="total"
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

  <MediaPixabayDialog v-model:open="pixabay.open.value">
    <PixabayBrowser
      v-model:type="stock.type.value"
      v-model:search="stock.search.value"
      v-model:orientation="stock.orientation.value"
      v-model:page="stock.page.value"
      :configured="stock.configured.value"
      :types="stock.types.value"
      :tiles="stock.tiles.value"
      :loading="stock.loading.value"
      :error="stock.error.value?.message ?? null"
      :total="stock.total.value"
      :page-count="stock.pageCount.value"
      @activate="pixabay.importTile"
    />
  </MediaPixabayDialog>
</template>
