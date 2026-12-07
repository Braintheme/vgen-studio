<script setup lang="ts">
import type { StockMediaType, StockOrientation } from '@vgen/shared';
import { Search } from '@lucide/vue';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Above stock results: file type, shape (photos) and the search words. */
defineProps<{
  types: readonly StockMediaType[];
  /** The service's name, for the search placeholder. */
  sourceLabel: string;
}>();

const type = defineModel<StockMediaType>('type', { required: true });
const search = defineModel<string>('search', { required: true });
const orientation = defineModel<StockOrientation>('orientation', { required: true });

const TYPE_LABELS: Readonly<Record<StockMediaType, string>> = { photo: 'Photos', video: 'Videos' };
const ORIENTATIONS: readonly { readonly value: StockOrientation; readonly label: string }[] = [
  { value: 'all', label: 'Any shape' },
  { value: 'vertical', label: 'Vertical' },
  { value: 'horizontal', label: 'Horizontal' },
];

const setType = (raw: unknown): void => {
  if (raw === 'photo' || raw === 'video') type.value = raw;
};
const setOrientation = (raw: unknown): void => {
  const option = ORIENTATIONS.find((candidate) => candidate.value === raw);
  if (option) orientation.value = option.value;
};
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <Select v-if="types.length > 1" :model-value="type" @update:model-value="setType">
      <SelectTrigger class="w-32" aria-label="File type">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="option in types" :key="option" :value="option">{{
          TYPE_LABELS[option]
        }}</SelectItem>
      </SelectContent>
    </Select>
    <Select v-if="type === 'photo'" :model-value="orientation" @update:model-value="setOrientation">
      <SelectTrigger class="w-36" aria-label="Shape">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="option in ORIENTATIONS" :key="option.value" :value="option.value">
          {{ option.label }}
        </SelectItem>
      </SelectContent>
    </Select>
    <div class="relative min-w-48 flex-1">
      <Search class="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        v-model="search"
        class="pl-8"
        :placeholder="`Search ${TYPE_LABELS[type].toLowerCase()} on ${sourceLabel}`"
      />
    </div>
  </div>
</template>
