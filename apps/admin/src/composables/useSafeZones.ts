import { computed, type WritableComputedRef } from 'vue';
import { useUiStore } from '@/stores/ui';

/** Whether previews show the safe zones (one switch for every template, kept in the browser). */
export const useSafeZones = (): WritableComputedRef<boolean> => {
  const store = useUiStore();
  return computed({
    get: () => store.showSafeZones,
    set: (show) => {
      store.setShowSafeZones(show);
    },
  });
};
