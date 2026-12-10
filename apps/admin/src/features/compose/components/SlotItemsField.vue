<script setup lang="ts">
import { Film } from '@lucide/vue';
import SchemaField from '@/components/schema-form/SchemaField.vue';
import type { CustomFieldSpec } from '@/components/schema-form/types';
import { formatDuration } from '@/lib/format';
import type { SlotItemsView, VideoRangeSource } from '@/features/compose/types';
import VideoRangeField from './VideoRangeField.vue';

/**
 * The settings of each file of a list slot (`MediaSlot.items`), one block per file in the slot's
 * order: its thumbnail and name, then its fields (a video's fragment with the trimmer).
 */
defineProps<{
  field: CustomFieldSpec;
  view: SlotItemsView | null;
  /** The video each `video-range` field trims, by field path. */
  videoSources: Readonly<Record<string, VideoRangeSource | null>>;
  /** The item being edited elsewhere (e.g. shown in the preview), highlighted. */
  activeIndex?: number | null;
}>();

const emit = defineEmits<{
  /** The owner picked an item (e.g. to show it in the preview). */
  select: [index: number];
}>();
</script>

<template>
  <div class="grid grid-cols-1 gap-3">
    <!-- A widget over many fields labels itself with a plain element (no FormLabel). -->
    <p class="text-sm font-medium">{{ field.label }}</p>
    <p v-if="!view || view.items.length === 0" class="text-sm text-muted-foreground">
      Add files to {{ view?.slotLabel ?? 'the media slot' }}: each one gets its settings here.
    </p>
    <section
      v-for="item in view?.items ?? []"
      :key="item.assetId"
      class="grid grid-cols-1 gap-3 rounded-lg border p-3"
      :class="{ 'border-primary': activeIndex === item.index }"
    >
      <button
        type="button"
        class="flex min-w-0 items-center gap-3 rounded-md text-left"
        :aria-label="`Show item ${String(item.index + 1)} in the preview`"
        @click="emit('select', item.index)"
      >
        <span class="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">
          <img v-if="item.thumbUrl" :src="item.thumbUrl" alt="" class="size-full object-cover" />
          <Film
            v-if="item.kind === 'video'"
            class="absolute right-0.5 bottom-0.5 size-3.5 rounded-sm bg-background/85 p-px"
          />
        </span>
        <span class="grid min-w-0">
          <span class="text-sm font-medium tabular-nums">{{ item.index + 1 }}</span>
          <span class="truncate text-xs text-muted-foreground">
            {{ item.name
            }}<template v-if="item.durationSec !== null"> · {{ formatDuration(item.durationSec) }}</template>
          </span>
        </span>
      </button>
      <template v-for="sub in item.fields" :key="sub.path">
        <VideoRangeField
          v-if="sub.kind === 'custom' && sub.widget === 'video-range'"
          :field="sub"
          :source="videoSources[sub.path] ?? null"
        />
        <SchemaField v-else-if="sub.kind !== 'custom'" :field="sub" />
      </template>
    </section>
  </div>
</template>
