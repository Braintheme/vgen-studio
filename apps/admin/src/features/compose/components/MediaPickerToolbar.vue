<script setup lang="ts">
import type { MediaOrientation } from '@vgen/shared';
import { Search } from '@lucide/vue';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { KIND_FILTER_OPTIONS, ORIENTATION_OPTIONS } from '@/features/compose/constants';
import type { PickerKindFilter, PickerOption } from '@/features/compose/types';

/** The library's filters in the media dialog: type, upload month, shape, name search. */
defineProps<{
  months: readonly PickerOption[];
}>();

const kind = defineModel<PickerKindFilter>('kind', { required: true });
const search = defineModel<string>('search', { required: true });
const month = defineModel<string | null>('month', { required: true });
const orientation = defineModel<MediaOrientation | null>('orientation', { required: true });

/** Reka's Select cannot hold `null`: "all" stands for no filter. */
const ALL = 'all';
const isOrientation = (value: string): value is MediaOrientation =>
  ORIENTATION_OPTIONS.some((option) => option.value === value);
const setKind = (raw: unknown): void => {
  const option = KIND_FILTER_OPTIONS.find((candidate) => candidate.value === raw);
  if (option) kind.value = option.value;
};
const setMonth = (raw: unknown): void => {
  month.value = typeof raw === 'string' && raw !== ALL ? raw : null;
};
const setOrientation = (raw: unknown): void => {
  orientation.value = typeof raw === 'string' && isOrientation(raw) ? raw : null;
};
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <Select :model-value="kind" @update:model-value="setKind">
      <SelectTrigger class="w-32" aria-label="File type">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="option in KIND_FILTER_OPTIONS" :key="option.value" :value="option.value">
          {{ option.label }}
        </SelectItem>
      </SelectContent>
    </Select>
    <Select :model-value="month ?? ALL" @update:model-value="setMonth">
      <SelectTrigger class="w-48" aria-label="Upload date">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem :value="ALL">All dates</SelectItem>
        <SelectItem v-for="option in months" :key="option.value" :value="option.value">
          {{ option.label }}
        </SelectItem>
      </SelectContent>
    </Select>
    <Select :model-value="orientation ?? ALL" @update:model-value="setOrientation">
      <SelectTrigger class="w-40" aria-label="Orientation">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem :value="ALL">Any orientation</SelectItem>
        <SelectItem v-for="option in ORIENTATION_OPTIONS" :key="option.value" :value="option.value">
          {{ option.label }}
        </SelectItem>
      </SelectContent>
    </Select>
    <div class="relative ml-auto w-full sm:w-56">
      <Search class="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        v-model="search"
        type="search"
        placeholder="Search media"
        class="pl-8"
        aria-label="Search media"
      />
    </div>
  </div>
</template>
