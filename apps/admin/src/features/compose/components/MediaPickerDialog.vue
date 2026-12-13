<script setup lang="ts">
import type { MediaDays, MediaOrientation, StockProviderId } from '@vgen/shared';
import { ArrowUp } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import FileDropzone from '@/components/common/FileDropzone.vue';
import ListPaging from '@/components/common/ListPaging.vue';
import MediaLibraryGrid from '@/components/common/MediaLibraryGrid.vue';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { SLOT_KIND_NOUNS } from '@/lib/media-kinds';
import { isStockProvider, STOCK_SOURCES } from '@/lib/stock';
import type { DayRange } from '@/lib/day-range';
import type { ListPagingMode, MediaTileView } from '@/lib/ui-types';
import { ACCEPT_BY_SLOT_KIND } from '@/features/compose/constants';
import type {
  PickerKindFilter,
  MediaPickerGroup,
  MediaPickerSlot,
  PickerTab,
} from '@/features/compose/types';
import MediaPickerGroups from './MediaPickerGroups.vue';
import MediaPickerToolbar from './MediaPickerToolbar.vue';

/** A slot's media dialog, as in WordPress: the library first, "Upload files" next to it. */
const props = defineProps<{
  target: MediaPickerSlot | null;
  tiles: readonly MediaTileView[];
  /** Days with files taken on them, for the date filter's calendar. */
  takenDays: MediaDays;
  paging: ListPagingMode;
  pageCount: number;
  total: number;
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  selectedCount: number;
  /** Groups with files of the slot's kind: open one to pick from it. */
  groups: readonly MediaPickerGroup[];
  /** The group whose files are shown, or `null`: all files. */
  openGroup: MediaPickerGroup | null;
  /** List slots (screenshots…) can take a whole group in one click. */
  canAddGroup: boolean;
  groupNote: string | null;
  uploadProgress: number | null;
}>();

const emit = defineEmits<{
  toggle: [id: string, range: boolean];
  /** Opens a library file large. */
  preview: [id: string];
  selectGroup: [groupId: string];
  browseGroup: [groupId: string | null];
  loadMore: [];
  toLatest: [];
  upload: [files: File[]];
  confirm: [];
}>();

const open = defineModel<boolean>('open', { required: true });
const tab = defineModel<PickerTab>('tab', { required: true });
const page = defineModel<number>('page', { required: true });
const kind = defineModel<PickerKindFilter>('kind', { required: true });
const search = defineModel<string>('search', { required: true });
const taken = defineModel<DayRange | null>('taken', { required: true });
const orientation = defineModel<MediaOrientation | null>('orientation', { required: true });

defineSlots<{
  /** A stock tab's content (search and results), supplied by the screen. */
  stock?: (props: { provider: StockProviderId }) => unknown;
  /** Dialogs opened over this one (a library file's preview). */
  overlay?: () => unknown;
}>();

const TABS: readonly { readonly id: PickerTab; readonly label: string }[] = [
  { id: 'library', label: 'Media library' },
  { id: 'upload', label: 'Upload files' },
  ...STOCK_SOURCES.map((source) => ({ id: source.id, label: source.label })),
];

/** One file of the slot's kind and several, e.g. `photo` / `photos`. */
const nouns = computed(() => SLOT_KIND_NOUNS[props.target?.kind ?? 'image']);
const hint = computed(() => {
  const target = props.target;
  if (!target) return '';
  if (target.paired) return 'Select one photo, or two: the original goes to Before and its edit to After.';
  if (target.replaceIndex !== null) return `Select one ${nouns.value[0]} to put in its place.`;
  return target.room > 1
    ? `Select up to ${String(target.room)} ${nouns.value[1]}.`
    : `Select one ${nouns.value[0]}.`;
});
const countLabel = computed(
  () => `${String(props.tiles.length)} of ${String(props.total)} ${nouns.value[1]}`,
);
const scroller = useTemplateRef<HTMLElement>('scroller');
const toLatest = (): void => {
  scroller.value?.scrollTo({ top: 0 });
  emit('toLatest');
};
</script>

<template>
  <Dialog v-model:open="open">
    <!-- A column: the grid scrolls, the header and the footer stay in view. -->
    <DialogContent class="flex h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
      <DialogHeader class="gap-3 border-b px-6 pt-6 pr-12">
        <DialogTitle>{{ target?.label ?? 'Media' }}</DialogTitle>
        <DialogDescription>{{ hint }}</DialogDescription>
        <div class="-mb-px flex gap-4" role="tablist">
          <button
            v-for="entry in TABS"
            :key="entry.id"
            type="button"
            role="tab"
            :aria-selected="tab === entry.id"
            class="border-b-2 pb-2 text-sm font-medium transition-colors outline-none focus-visible:text-foreground focus-visible:underline"
            :class="
              tab === entry.id
                ? 'border-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            "
            @click="tab = entry.id"
          >
            {{ entry.label }}
          </button>
        </div>
      </DialogHeader>
      <div v-if="isStockProvider(tab)" class="min-h-0 flex-1 overflow-y-auto p-6">
        <slot name="stock" :provider="tab" />
      </div>
      <div v-else-if="tab === 'upload'" class="grid flex-1 content-center gap-4 p-6">
        <FileDropzone
          class="min-h-72"
          :accept="ACCEPT_BY_SLOT_KIND[target?.kind ?? 'image']"
          multiple
          :disabled="uploadProgress !== null"
          :hint="`Drop ${nouns[1]} here or click to select files. They go into the library, selected.`"
          @files="emit('upload', $event)"
        />
        <Progress v-if="uploadProgress !== null" :model-value="uploadProgress * 100" class="h-1.5" />
      </div>
      <template v-else>
        <div class="border-b px-6 py-3">
          <MediaPickerToolbar
            v-model:kind="kind"
            v-model:search="search"
            v-model:taken="taken"
            v-model:orientation="orientation"
            :taken-days="takenDays"
          />
        </div>
        <div ref="scroller" class="relative min-h-0 flex-1 overflow-y-auto p-6">
          <MediaPickerGroups
            v-if="groups.length > 0"
            :groups="groups"
            :active="openGroup"
            :can-add-all="canAddGroup"
            :note="groupNote"
            @open="emit('browseGroup', $event)"
            @add-all="emit('selectGroup', $event)"
          />
          <MediaLibraryGrid
            :tiles="tiles"
            :loading="loading"
            :empty-title="`No ${nouns[1]} found`"
            @toggle="(id, range) => emit('toggle', id, range)"
            @open="emit('preview', $event)"
          />
          <ListPaging
            v-if="tiles.length > 0"
            v-model:page="page"
            :paging="paging"
            :page-count="pageCount"
            :has-more="hasMore"
            :loading-more="loadingMore"
            :count-label="countLabel"
            @load-more="emit('loadMore')"
          />
          <Button
            v-if="paging === 'scroll'"
            size="sm"
            class="sticky bottom-0 left-full mt-2 shadow-md"
            @click="toLatest"
          >
            <ArrowUp /> Jump to latest
          </Button>
        </div>
      </template>
      <DialogFooter class="items-center border-t bg-background px-6 py-4">
        <span v-if="selectedCount > 0" class="mr-auto text-sm text-muted-foreground"
          >{{ selectedCount }} selected</span
        >
        <Button variant="outline" @click="open = false">Cancel</Button>
        <Button v-if="target?.replaceIndex != null" :disabled="selectedCount === 0" @click="emit('confirm')">
          Replace
        </Button>
        <Button v-else :disabled="selectedCount === 0" @click="emit('confirm')">
          Add {{ selectedCount > 0 ? selectedCount : '' }}
        </Button>
      </DialogFooter>
      <slot name="overlay" />
    </DialogContent>
  </Dialog>
</template>
