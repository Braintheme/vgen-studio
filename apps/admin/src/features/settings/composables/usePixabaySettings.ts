import type { PixabaySettingsDto } from '@vgen/shared';
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useConfirm } from '@/composables/useConfirm';
import { useNotify } from '@/composables/useNotify';
import type { ApiRequestError } from '@/queries/errors';
import {
  useClearPixabaySettingsMutation,
  usePixabaySettingsQuery,
  useUpdatePixabaySettingsMutation,
} from '@/queries/settings';

export interface PixabaySettingsState {
  readonly settings: ComputedRef<PixabaySettingsDto | null>;
  readonly isLoading: ComputedRef<boolean>;
  readonly error: ComputedRef<ApiRequestError | null>;
  readonly retry: () => void;
  readonly saving: ComputedRef<boolean>;
  /** The key being typed (cleared once saved). */
  readonly draftKey: Ref<string>;
  /** Checks the typed key with Pixabay and saves it. */
  readonly save: () => Promise<void>;
  readonly remove: () => Promise<void>;
}

/** The Pixabay API key: its state, saving a new one (checked first) and removing it. */
export const usePixabaySettings = (): PixabaySettingsState => {
  const query = usePixabaySettingsQuery();
  const update = useUpdatePixabaySettingsMutation();
  const clear = useClearPixabaySettingsMutation();
  const notify = useNotify();
  const confirm = useConfirm();
  const draftKey = ref('');

  return {
    settings: computed(() => query.data.value ?? null),
    isLoading: computed(() => query.isLoading.value),
    error: computed(() => query.error.value),
    retry: () => {
      void query.refetch();
    },
    saving: computed(() => update.isPending.value || clear.isPending.value),
    draftKey,
    save: async () => {
      const apiKey = draftKey.value.trim();
      if (!apiKey) return;
      try {
        await update.mutateAsync({ apiKey });
        draftKey.value = '';
        notify.success(
          'Pixabay is connected',
          'Search photos and videos from the media dialog and the Media page.',
        );
      } catch (error) {
        notify.error('The key was not saved', error);
      }
    },
    remove: async () => {
      const confirmed = await confirm({
        title: 'Remove the Pixabay key?',
        description:
          'Pixabay search stops working until a key is added again. Imported files stay in the library.',
        confirmLabel: 'Remove',
        tone: 'destructive',
      });
      if (!confirmed) return;
      try {
        await clear.mutateAsync();
      } catch (error) {
        notify.error('Could not remove the key', error);
      }
    },
  };
};
