import { MEDIA_GROUP_LIMIT, type MediaGroupDto } from '@vgen/shared';
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useNotify } from '@/composables/useNotify';
import { useUploadMediaMutation } from '@/queries/media';
import { useUpdateMediaGroupMutation } from '@/queries/media-groups';
import type { MediaLibraryState } from './useMediaLibrary';

export interface MediaUploadState {
  /** Upload progress 0..1, or null when idle. */
  readonly progress: Readonly<Ref<number | null>>;
  readonly uploading: ComputedRef<boolean>;
  readonly upload: (files: readonly File[]) => Promise<void>;
  /** Uploads into the library and adds the new files to the group. */
  readonly uploadTo: (group: MediaGroupDto, files: readonly File[]) => Promise<void>;
}

const files = (count: number): string => `${String(count)} ${count === 1 ? 'file' : 'files'}`;

/**
 * Uploads straight into the library (no template needed). The new files end up selected, so
 * "Create group" is one click away; or they go straight into an open group.
 */
export const useMediaUpload = (library: MediaLibraryState): MediaUploadState => {
  const notify = useNotify();
  const mutation = useUploadMediaMutation();
  const update = useUpdateMediaGroupMutation();
  const progress = ref<number | null>(null);
  const send = (chosen: readonly File[]) =>
    mutation.mutateAsync({
      files: chosen,
      onProgress: (fraction) => {
        progress.value = fraction;
      },
    });

  return {
    progress,
    uploading: computed(() => progress.value !== null),
    uploadTo: async (group, chosen) => {
      if (chosen.length === 0 || progress.value !== null) return;
      const room = MEDIA_GROUP_LIMIT - group.items.length;
      if (chosen.length > room) {
        notify.error(
          `“${group.name}” has room for ${files(Math.max(0, room))}`,
          `A group holds at most ${String(MEDIA_GROUP_LIMIT)} files. Nothing was uploaded.`,
        );
        return;
      }
      progress.value = 0;
      try {
        const assets = await send(chosen);
        try {
          const next = await update.mutateAsync({
            id: group.id,
            patch: { addIds: assets.map((asset) => asset.id) },
          });
          notify.success(
            `${files(assets.length)} uploaded to “${next.name}”`,
            `${files(next.items.length)} in the group now`,
          );
        } catch (error) {
          notify.error('Uploaded, but not added to the group', error);
        }
      } catch (error) {
        notify.error('Could not upload', error);
      } finally {
        progress.value = null;
      }
    },
    upload: async (chosen) => {
      if (chosen.length === 0 || progress.value !== null) return;
      progress.value = 0;
      try {
        const assets = await send(chosen);
        // The new files must be on screen: a date range could hide them.
        library.taken.value = null;
        library.selectOnly(
          assets.map((asset) => ({ ...asset, renderCount: 0, projectCount: 0, groupCount: 0 })),
        );
        notify.success(
          `${String(assets.length)} ${assets.length === 1 ? 'file' : 'files'} uploaded`,
          'They are selected: make a group of them from the bar below.',
        );
      } catch (error) {
        notify.error('Could not upload', error);
      } finally {
        progress.value = null;
      }
    },
  };
};
