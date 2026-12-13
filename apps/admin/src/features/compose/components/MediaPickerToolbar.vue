<script setup lang="ts">
import type { MediaDays, MediaOrientation } from '@vgen/shared';
import { Search } from '@lucide/vue';
import TakenDateFilter from '@/components/common/TakenDateFilter.vue';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { KIND_FILTER_OPTIONS, ORIENTATION_OPTIONS } from '@/features/compose/constants';
import type { DayRange } from '@/lib/day-range';
import type { PickerKindFilter } from '@/features/compose/types';

/** The library's filters in the media dialog: type, date taken, shape, name search. */
defineProps<{
  takenDays: MediaDays;
}>();

const kind = defineModel<PickerKindFilter>('kind', { required: true });
const search = defineModel<string>('search', { required: true });
const taken = defineModel<DayRange | null>('taken', { required: true });
const orientation = defineModel<MediaOrientation | null>('orientation', { required: true });

/** Reka's Select cannot hold `null`: "all" stands for no filter. */
const ALL = 'all';
const isOrientation = (value: string): value is MediaOrientation =>
  ORIENTATION_OPTIONS.some((option) => option.value === value);
const setKind = (raw: unknown): void => {
  const option = KIND_FILTER_OPTIONS.find((candidate) => candidate.value === raw);
  if (option) kind.value = option.value;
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
    <TakenDateFilter v-model="taken" :days="takenDays" />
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
