import {
  slotAccepts,
  slotFileKinds,
  type MediaAssetDto,
  type MediaKind,
  type StockFragment,
  type StockMediaType,
  type TemplateDefinition,
} from '@vgen/shared';
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { useDraftMediaUsage } from '@/composables/useDraftMediaUsage';
import { useMediaPreview, type MediaPreviewState } from '@/composables/useMediaPreview';
import { useNotify } from '@/composables/useNotify';
import { useStockBrowser, type StockBrowserState } from '@/composables/useStockBrowser';
import { SLOT_KIND_NOUNS } from '@/lib/media-kinds';
import { orderByIds, toMediaTiles } from '@/lib/media-library';
import { toMediaPreview } from '@/lib/media-preview';
import { orderByName, pairOf } from '@/lib/media-pairs';
import { rangeSelect } from '@/lib/range-select';
import { DEFAULT_STOCK_PROVIDER, isStockProvider } from '@/lib/stock';
import type { MediaPreviewView, MediaTileView, StockTileView } from '@/lib/ui-types';
import { isNearRange, type SlotTrim, type VideoRangeValue } from '@/lib/video-range';
import { useUploadMediaMutation } from '@/queries/media';
import { useMediaGroupsQuery } from '@/queries/media-groups';
import type { DraftMedia } from '@/stores/compose-draft';
import { FIELD_SLOT_PREFIX } from '@/features/compose/constants';
import type { MediaPickerGroup, MediaPickerSlot, PickerTab } from '@/features/compose/types';
import { useLibraryBrowser, type LibraryBrowserState } from './useLibraryBrowser';

export interface MediaPickerState {
  readonly open: Ref<boolean>;
  readonly slot: Ref<MediaPickerSlot | null>;
  /** "Media library" (the default) or "Upload files". */
  readonly tab: Ref<PickerTab>;
  /** Filters, pages and "Load more" of the library tab. */
  readonly browser: LibraryBrowserState;
  /** The stock tab on screen (Pixabay, …): search in the slot's kinds. */
  readonly stock: StockBrowserState;
  /** Imports a stock result (or a part of a video) and selects it like a library file. */
  readonly addStock: (tile: StockTileView, fragment?: StockFragment) => Promise<void>;
  /** Selects or unselects a stock result that is in the library already. */
  readonly toggleStock: (tile: StockTileView) => void;
  /** Tiles on screen (with the selection). */
  readonly tiles: ComputedRef<readonly MediaTileView[]>;
  readonly selectedCount: ComputedRef<number>;
  /** Upload progress (0..1) while files from the computer go into the library, else `null`. */
  readonly uploadProgress: Readonly<Ref<number | null>>;
  /** Uploads files into the library, then shows the library with them selected. */
  readonly upload: (files: File[]) => void;
  /** Groups holding files of the slot's kind (every slot): open one to pick from it. */
  readonly groups: ComputedRef<readonly MediaPickerGroup[]>;
  /** Whether a whole group can be added at once (list slots only). */
  readonly canAddGroup: ComputedRef<boolean>;
  /** The group whose files the library shows, or `null`: all files. */
  readonly openGroup: ComputedRef<MediaPickerGroup | null>;
  /** Shows only a group's files (in the group's order), or all files again (`null`). */
  readonly browseGroup: (groupId: string | null) => void;
  /** Adds a group's files (of the slot's kind, as many as fit) to the selection, in the group's order. */
  readonly selectGroup: (groupId: string) => void;
  /** Set when a picked group had more files than the slot can still take. */
  readonly groupNote: Readonly<Ref<string | null>>;
  /** Whether the slot can take files from the library (photos and videos only). */
  readonly canBrowse: (slotKey: string) => boolean;
  readonly openFor: (slotKey: string) => void;
  /** Opens the dialog to replace one item of a list slot with one file. */
  readonly openForReplace: (slotKey: string, index: number) => void;
  /** Opens the dialog for a settings image (`image-asset`): one photo, picked as `field:<path>`. */
  readonly openForField: (path: string, label: string) => void;
  /** `range` (Shift): selects from the last clicked file to this one, as many as fit. */
  readonly toggle: (id: string, range?: boolean) => void;
  readonly confirm: () => void;
  /** The file opened large (previous / next over the files on screen). */
  readonly preview: MediaPreviewState;
  readonly previewItem: ComputedRef<MediaPreviewView | null>;
  /** The open slot's fragment rules (a video slot with a range), else null. */
  readonly previewTrim: ComputedRef<SlotTrim | null>;
  /** The part chosen for a selected video, if any. */
  readonly fragmentOf: (id: string) => VideoRangeValue | null;
  /** The slot takes one file: the preview adds it at once. */
  readonly single: ComputedRef<boolean>;
  /** No room left for one more file. */
  readonly full: ComputedRef<boolean>;
  /** From the preview: selects a file with its part, updates the part, or unselects the file. */
  readonly selectFromPreview: (id: string, fragment: VideoRangeValue | null) => void;
  /** From the preview of a one-file slot: adds the file (with its part) and closes the dialog. */
  readonly addFromPreview: (id: string, fragment: VideoRangeValue | null) => void;
}

/**
 * The media dialog of a slot, as in WordPress: the library first (filters, pages, "Load more"),
 * an "Upload files" tab next to it (uploads land in the library, selected). A before / after
 * slot takes two files: both slots fill.
 */
export const useMediaPicker = (
  template: TemplateDefinition,
  media: Readonly<Ref<DraftMedia>>,
  /**
   * `fragments`: parts chosen in the preview for the picked videos (asset id -> part);
   * `replaceIndex`: the list item the one picked file replaces, or `null`: the files are added.
   */
  pick: (
    slotKey: string,
    ids: readonly string[],
    fragments: ReadonlyMap<string, VideoRangeValue>,
    replaceIndex: number | null,
  ) => void,
  /** A slot's fragment rules, or null: the slot has no range. */
  trimOf: (slotKey: string) => SlotTrim | null,
): MediaPickerState => {
  const open = ref(false);
  const slot = ref<MediaPickerSlot | null>(null);
  const tab = ref<PickerTab>('library');
  const selected = ref<readonly string[]>([]);
  /** Parts chosen in the preview, by video id (only selected files count). */
  const fragments = ref<ReadonlyMap<string, VideoRangeValue>>(new Map());
  const draftUsage = useDraftMediaUsage();
  const notify = useNotify();
  // A slot of photos and videos lists every file.
  const browser = useLibraryBrowser(() => {
    const kind = slot.value?.kind ?? 'image';
    return kind === 'visual' ? 'all' : kind;
  }, open);
  /** The last file clicked without Shift: where a Shift-click range starts. */
  let anchor: string | null = null;
  const otherKind = (kind: MediaKind): boolean => !slot.value || !slotAccepts(slot.value.kind, kind);
  // Names of every file seen while the dialog is open (selected files may be on other pages).
  const names = new Map<string, string>();
  watch(browser.items, (items) => {
    items.forEach((item) => names.set(item.id, item.originalName));
  });
  const stock = useStockBrowser({
    provider: () => (isStockProvider(tab.value) ? tab.value : DEFAULT_STOCK_PROVIDER),
    types: () =>
      slotFileKinds(slot.value?.kind ?? 'image').map((kind): StockMediaType =>
        kind === 'image' ? 'photo' : 'video',
      ),
    enabled: () => open.value && isStockProvider(tab.value),
    selected: () => selected.value,
  });
  /** Selects a file, or unselects it when it is selected. */
  const flip = (id: string): void => {
    if (selected.value.includes(id)) {
      selected.value = selected.value.filter((selectedId) => selectedId !== id);
    } else {
      select([id]);
    }
  };
  const uploadMutation = useUploadMediaMutation();
  const uploadProgress = ref<number | null>(null);
  /** Adds ids to the selection, as many as the slot takes (one slot: the last one wins). */
  const select = (ids: readonly string[]): void => {
    const room = slot.value?.room ?? 0;
    if (room === 1) {
      selected.value = ids.slice(-1);
      return;
    }
    const merged = [...selected.value, ...ids.filter((id) => !selected.value.includes(id))];
    selected.value = merged.slice(0, room);
  };
  // A list slot (e.g. settings screenshots) can take a whole group at once; every slot can pick
  // single files from a group.
  const listSlot = computed(() => slot.value !== null && !slot.value.paired && slot.value.room > 1);
  const groupsQuery = useMediaGroupsQuery(() => open.value);
  const groups = computed<readonly MediaPickerGroup[]>(() =>
    (groupsQuery.data.value ?? [])
      .map((group) => {
        const files = group.items.filter((item) => !otherKind(item.kind));
        return {
          id: group.id,
          name: group.name,
          count: files.length,
          previewUrl: files[0]?.thumbUrl ?? files[0]?.previewUrl ?? null,
        };
      })
      .filter((group) => group.count > 0),
  );
  /** Files on screen: an open group's files in the group's order (the API sorts by date). */
  const items = computed(() => {
    const groupId = browser.group.value;
    const group = groupId ? groupsQuery.data.value?.find((candidate) => candidate.id === groupId) : null;
    return group
      ? orderByIds(
          browser.items.value,
          group.items.map((item) => item.id),
        )
      : browser.items.value;
  });
  const groupNote = ref<string | null>(null);
  const groupFiles = (groupId: string): string[] => {
    const group = groupsQuery.data.value?.find((candidate) => candidate.id === groupId);
    return group ? group.items.filter((item) => !otherKind(item.kind)).map((item) => item.id) : [];
  };

  const preview = useMediaPreview(() => items.value.map((item) => item.id));
  // A file unselected anywhere (the grid, the preview) forgets its part.
  watch(selected, (ids) => {
    if ([...fragments.value.keys()].some((id) => !ids.includes(id))) {
      fragments.value = new Map([...fragments.value].filter(([id]) => ids.includes(id)));
    }
  });
  const fragmentOf = (id: string): VideoRangeValue | null =>
    selected.value.includes(id) ? (fragments.value.get(id) ?? null) : null;
  const setFragment = (id: string, fragment: VideoRangeValue | null): void => {
    const next = new Map(fragments.value);
    if (fragment) next.set(id, fragment);
    else next.delete(id);
    fragments.value = next;
  };
  const room = (): number => slot.value?.room ?? 0;
  const single = computed(() => room() === 1);
  const confirm = (): void => {
    const target = slot.value;
    if (target && selected.value.length > 0) {
      // A pair goes in by file name (the original before its edit); a list in picking order.
      const nameOf = (id: string): string => names.get(id) ?? '';
      const chosen = new Map(
        selected.value.flatMap((id) => {
          const fragment = fragments.value.get(id);
          return fragment ? [[id, fragment] as const] : [];
        }),
      );
      pick(
        target.key,
        target.paired ? orderByName(selected.value, nameOf) : selected.value,
        chosen,
        target.replaceIndex,
      );
    }
    preview.close();
    open.value = false;
  };

  const show = (target: MediaPickerSlot): void => {
    slot.value = target;
    selected.value = [];
    fragments.value = new Map();
    preview.close();
    groupNote.value = null;
    tab.value = 'library';
    anchor = null;
    browser.reset();
    open.value = true;
  };

  return {
    open,
    slot,
    tab,
    browser,
    tiles: computed(() => {
      if (!open.value) return [];
      const reason = `This slot takes ${slot.value ? SLOT_KIND_NOUNS[slot.value.kind][1] : 'other files'}`;
      return toMediaTiles(items.value, draftUsage.value, new Set(selected.value)).map((tile) =>
        otherKind(tile.kind) ? { ...tile, disabledReason: reason } : tile,
      );
    }),
    stock,
    addStock: async (tile, fragment) => {
      const id = await stock.add(tile, fragment);
      if (!id) return;
      names.set(id, `${tile.provider}-${tile.id}`);
      if (!selected.value.includes(id)) select([id]);
      if (fragment) notify.success('Part added and selected', `${tile.tags} · by ${tile.author}`);
    },
    toggleStock: (tile) => {
      if (tile.assetId) flip(tile.assetId);
    },
    selectedCount: computed(() => selected.value.length),
    uploadProgress,
    upload: (files) => {
      if (files.length === 0 || uploadProgress.value !== null) return;
      uploadProgress.value = 0;
      uploadMutation.mutate(
        {
          files,
          onProgress: (fraction) => {
            uploadProgress.value = fraction;
          },
        },
        {
          onSuccess: (assets: MediaAssetDto[]) => {
            const fitting = assets.filter((asset) => !otherKind(asset.kind));
            fitting.forEach((asset) => names.set(asset.id, asset.originalName));
            // The new files are the newest: the first page, with no filter hiding them.
            browser.reset();
            groupNote.value = null;
            anchor = null;
            select(fitting.map((asset) => asset.id));
            tab.value = 'library';
          },
          onError: (error) => {
            notify.error('Upload failed', error);
          },
          onSettled: () => {
            uploadProgress.value = null;
          },
        },
      );
    },
    groups,
    canAddGroup: listSlot,
    openGroup: computed(() => groups.value.find((group) => group.id === browser.group.value) ?? null),
    browseGroup: (groupId) => {
      browser.group.value = groupId;
      groupNote.value = null;
      anchor = null;
    },
    selectGroup: (groupId) => {
      // Added to the files picked so far (in the group's order), as many as the slot still takes.
      const fresh = groupFiles(groupId).filter((id) => !selected.value.includes(id));
      const free = Math.max(0, (slot.value?.room ?? 0) - selected.value.length);
      select(fresh);
      anchor = null;
      groupNote.value =
        fresh.length > free
          ? `The slot takes ${String(free)} more: the first ${String(free)} of ${String(fresh.length)} are selected.`
          : null;
    },
    groupNote,
    canBrowse: (slotKey) => template.mediaSlots.some((candidate) => candidate.key === slotKey),
    openFor: (slotKey) => {
      const definition = template.mediaSlots.find((candidate) => candidate.key === slotKey);
      if (!definition) return;
      const value = media.value[slotKey];
      const used = Array.isArray(value) ? value.length : 0;
      const paired = !definition.multiple && pairOf(template.ui?.slotActions, slotKey) !== null;
      show({
        key: slotKey,
        label: definition.label,
        kind: definition.kind,
        room: definition.multiple ? Math.max(0, definition.multiple.max - used) : paired ? 2 : 1,
        paired,
        replaceIndex: null,
      });
    },
    openForReplace: (slotKey, index) => {
      const definition = template.mediaSlots.find((candidate) => candidate.key === slotKey);
      if (!definition) return;
      show({
        key: slotKey,
        label: `Replace ${definition.label.toLowerCase()} ${String(index + 1)}`,
        kind: definition.kind,
        room: 1,
        paired: false,
        replaceIndex: index,
      });
    },
    openForField: (path, label) => {
      show({
        key: `${FIELD_SLOT_PREFIX}${path}`,
        label,
        kind: 'image',
        room: 1,
        paired: false,
        replaceIndex: null,
      });
    },
    toggle: (id, range = false) => {
      const room = slot.value?.room ?? 0;
      const shown = items.value;
      const ranged =
        range && room > 1
          ? rangeSelect({
              order: shown.map((item) => item.id),
              selected: selected.value,
              anchor,
              target: id,
              room,
              disabled: new Set(shown.filter((item) => otherKind(item.kind)).map((item) => item.id)),
            })
          : null;
      if (ranged) {
        selected.value = ranged;
        return;
      }
      anchor = id;
      if (selected.value.includes(id)) {
        selected.value = selected.value.filter((selectedId) => selectedId !== id);
      } else if (room === 1) {
        selected.value = [id];
      } else if (selected.value.length < room) {
        selected.value = [...selected.value, id];
      }
    },
    confirm,
    preview,
    previewItem: computed(() => {
      const id = preview.openId.value;
      const item = id === null ? undefined : items.value.find((candidate) => candidate.id === id);
      if (!item) return null;
      const view = toMediaPreview(item, selected.value.includes(item.id));
      return otherKind(item.kind)
        ? {
            ...view,
            disabledReason: `This slot takes ${slot.value ? SLOT_KIND_NOUNS[slot.value.kind][1] : 'other files'}`,
          }
        : view;
    }),
    previewTrim: computed(() => (slot.value ? trimOf(slot.value.key) : null)),
    fragmentOf,
    single,
    full: computed(() => !single.value && selected.value.length >= room()),
    selectFromPreview: (id, fragment) => {
      const isSelected = selected.value.includes(id);
      const stored = fragmentOf(id);
      const same = stored === null || fragment === null ? stored === fragment : isNearRange(stored, fragment);
      if (isSelected && same) {
        selected.value = selected.value.filter((selectedId) => selectedId !== id);
        setFragment(id, null);
        return;
      }
      if (!isSelected) {
        if (selected.value.length >= room()) return;
        select([id]);
      }
      anchor = id;
      setFragment(id, fragment);
    },
    addFromPreview: (id, fragment) => {
      selected.value = [id];
      fragments.value = new Map(fragment ? [[id, fragment]] : []);
      confirm();
    },
  };
};
