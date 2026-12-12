<script setup lang="ts">
import { Check, FileImage, Film, Maximize2 } from '@lucide/vue';
import { Badge } from '@/components/ui/badge';
import type { MediaTileView } from '@/lib/ui-types';

/**
 * One file of the media library: preview, size, age, what uses it. A click toggles the
 * selection; with Shift it selects the range from the last clicked file (`range`). The corner
 * button opens the file large (`open`), also when it cannot be selected here.
 */
defineProps<{
  tile: MediaTileView;
}>();

const emit = defineEmits<{
  toggle: [id: string, range: boolean];
  open: [id: string];
}>();
</script>

<template>
  <div class="group relative">
    <button
      type="button"
      class="relative w-full overflow-hidden rounded-lg border bg-card text-left transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      :class="[
        tile.selected ? 'ring-2 ring-primary' : '',
        tile.disabledReason ? 'cursor-not-allowed opacity-40' : '',
      ]"
      :aria-pressed="tile.selected"
      :disabled="tile.disabledReason !== undefined"
      :title="tile.disabledReason"
      @mousedown="(event: MouseEvent) => event.shiftKey && event.preventDefault()"
      @click="(event: MouseEvent) => emit('toggle', tile.id, event.shiftKey)"
    >
      <div class="relative aspect-square bg-muted">
        <img
          v-if="tile.thumbUrl"
          :src="tile.thumbUrl"
          :alt="tile.name"
          loading="lazy"
          class="size-full object-cover"
        />
        <div v-else class="flex size-full items-center justify-center text-muted-foreground">
          <Film v-if="tile.kind === 'video'" class="size-8" />
          <FileImage v-else class="size-8" />
        </div>
        <span
          class="absolute top-2 left-2 flex size-5 items-center justify-center rounded-full border-2 border-white shadow"
          :class="
            tile.selected
              ? 'bg-primary text-primary-foreground'
              : 'bg-black/30 opacity-0 group-hover:opacity-100'
          "
        >
          <Check v-if="tile.selected" class="size-3" />
        </span>
        <Badge v-if="tile.durationLabel" variant="secondary" class="absolute right-2 bottom-2 gap-1">
          <Film class="size-3" /> {{ tile.durationLabel }}
        </Badge>
      </div>
      <div class="grid gap-1.5 p-2">
        <span class="truncate text-xs font-medium" :title="tile.name">{{ tile.name }}</span>
        <span class="text-[11px] text-muted-foreground">{{ tile.sizeLabel }} · {{ tile.dateLabel }}</span>
        <div class="flex flex-wrap gap-1">
          <Badge
            v-for="name in tile.draftTemplates"
            :key="name"
            class="bg-amber-500/15 text-amber-700 dark:text-amber-300"
            variant="outline"
            :title="`In the draft of ${name}`"
          >
            Draft: {{ name }}
          </Badge>
          <Badge v-if="tile.renderCount > 0" variant="secondary">
            {{ tile.renderCount }} render{{ tile.renderCount === 1 ? '' : 's' }}
          </Badge>
          <Badge v-if="tile.projectCount > 0" variant="secondary">
            {{ tile.projectCount }} project{{ tile.projectCount === 1 ? '' : 's' }}
          </Badge>
          <Badge v-if="tile.groupCount > 0" variant="secondary">
            {{ tile.groupCount }} group{{ tile.groupCount === 1 ? '' : 's' }}
          </Badge>
          <Badge
            v-if="
              tile.renderCount === 0 &&
              tile.projectCount === 0 &&
              tile.groupCount === 0 &&
              tile.draftTemplates.length === 0
            "
            variant="outline"
            class="text-muted-foreground"
          >
            Unused
          </Badge>
        </div>
      </div>
    </button>
    <button
      type="button"
      class="absolute top-2 right-2 flex size-7 items-center justify-center rounded-md bg-black/50 text-white opacity-0 shadow transition-opacity group-hover:opacity-100 hover:bg-black/70 [@media(hover:none)]:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      title="Open"
      @click="emit('open', tile.id)"
    >
      <Maximize2 class="size-4" /><span class="sr-only">Open file</span>
    </button>
  </div>
</template>
