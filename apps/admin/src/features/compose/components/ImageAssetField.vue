<script setup lang="ts">
import { ImageIcon, X } from '@lucide/vue';
import type { CustomFieldSpec } from '@/components/schema-form/types';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form';
import type { SettingsImageView } from '@/features/compose/types';

/** A library image kept with the settings (e.g. a title's PNG): its thumbnail, choose, remove. */
defineProps<{
  field: CustomFieldSpec;
  /** Library images in settings, by asset id. */
  images: Readonly<Record<string, SettingsImageView>>;
}>();

const emit = defineEmits<{
  /** Opens the media dialog for this field. */
  browse: [path: string, label: string];
}>();
</script>

<template>
  <FormField v-slot="{ value, handleChange }" :name="field.path">
    <!-- A plain label: the row holds two buttons, no single control. -->
    <div class="grid grid-cols-1 gap-2">
      <span class="text-sm font-medium">{{ field.label }}</span>
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="grid size-14 shrink-0 place-items-center overflow-hidden rounded-md border bg-[repeating-conic-gradient(#e5e5e5_0_25%,#fff_0_50%)] bg-[length:12px_12px]"
          :aria-label="`Choose ${field.label}`"
          @click="emit('browse', field.path, field.label)"
        >
          <img
            v-if="typeof value === 'string' && images[value]"
            :src="images[value]?.url"
            alt=""
            class="size-full object-contain"
          />
          <ImageIcon v-else class="size-5 text-muted-foreground" />
        </button>
        <div class="grid min-w-0 flex-1 gap-1">
          <span class="truncate text-sm text-muted-foreground">
            {{ typeof value === 'string' ? (images[value]?.name ?? 'Loading…') : 'None' }}
          </span>
          <div class="flex gap-2">
            <Button size="sm" variant="outline" @click="emit('browse', field.path, field.label)">
              {{ typeof value === 'string' ? 'Change' : 'Choose' }}
            </Button>
            <Button v-if="typeof value === 'string'" size="sm" variant="ghost" @click="handleChange(null)">
              <X /> Remove
            </Button>
          </div>
        </div>
      </div>
    </div>
  </FormField>
</template>
