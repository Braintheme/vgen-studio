import type { TextLook } from '@vgen/shared';
import { computed, type WritableComputedRef } from 'vue';

/** Two-way bindings to single look properties: reads `look()`, writes patches through `patch`. */
export const lookBinding =
  (look: () => TextLook, patch: (value: Partial<TextLook>) => void) =>
  <K extends keyof TextLook>(key: K): WritableComputedRef<TextLook[K]> =>
    computed<TextLook[K]>({
      get: () => look()[key],
      set: (value) => {
        // A one-key object is a valid patch of that key.
        const change: Partial<TextLook> = {};
        change[key] = value;
        patch(change);
      },
    });
