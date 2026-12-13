<script setup lang="ts">
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from '@lucide/vue';
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  addMonths,
  inRange,
  monthGrid,
  monthLabel,
  monthOf,
  pickDay,
  rangeLabel,
  type DayRange,
} from '@/lib/day-range';

/**
 * The "date taken" filter: a calendar where the days with photos / videos taken on them carry a
 * dot; a click picks a day, a second click makes a range. Files without a date are left out.
 */
const props = defineProps<{
  /** Days with files taken on them and how many (oldest first). */
  days: readonly { readonly day: string; readonly count: number }[];
}>();

/** `null`: any date (files without a date included). */
const range = defineModel<DayRange | null>({ required: true });

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const open = ref(false);
/** After the first click: the range waits for its other end. */
const picking = ref(false);
const counts = computed(() => new Map(props.days.map((entry) => [entry.day, entry.count])));
const months = computed(() => [...new Set(props.days.map((entry) => monthOf(entry.day)))]);
const latestMonth = (): string => months.value.at(-1) ?? new Date().toISOString().slice(0, 7);
const month = ref(latestMonth());
const weeks = computed(() => monthGrid(month.value));
const earlier = computed(() => months.value.filter((candidate) => candidate < month.value).at(-1) ?? null);
const later = computed(() => months.value.find((candidate) => candidate > month.value) ?? null);

// Opening shows the selected range, or the latest month with files.
watch(open, (isOpen) => {
  if (!isOpen) return;
  picking.value = false;
  month.value = range.value ? monthOf(range.value.to) : latestMonth();
});

const pick = (day: string): void => {
  const next = pickDay(range.value, picking.value, day);
  range.value = next.range;
  picking.value = next.open;
};

const isEnd = (day: string): boolean => range.value?.from === day || range.value?.to === day;

/** Range ends filled, days inside tinted; days with files bold and dotted. */
const cellClass = (cell: { readonly day: string; readonly outside: boolean }): string[] => {
  const end = isEnd(cell.day);
  return [
    end
      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
      : inRange(range.value, cell.day)
        ? 'bg-primary/15 hover:bg-primary/25'
        : 'hover:bg-accent',
    counts.value.has(cell.day) ? 'font-semibold' : end ? '' : 'text-muted-foreground',
    cell.outside ? 'opacity-50' : '',
  ];
};

const dayTitle = (day: string): string => {
  const count = counts.value.get(day);
  return count ? `${String(count)} file${count === 1 ? '' : 's'}` : 'Nothing taken this day';
};

const label = computed(() => (range.value ? rangeLabel(range.value) : 'Any date taken'));
</script>

<template>
  <div class="flex items-center">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <Button variant="outline" :class="range ? 'rounded-r-none border-r-0' : ''" aria-label="Date taken">
          <CalendarDays />
          <span class="tabular-nums">{{ label }}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" class="w-auto p-3">
        <div class="mb-2 flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            class="size-7"
            :disabled="earlier === null"
            title="Previous month with files"
            @click="earlier && (month = earlier)"
          >
            <ChevronsLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            class="size-7"
            title="Previous month"
            @click="month = addMonths(month, -1)"
          >
            <ChevronLeft />
          </Button>
          <span class="flex-1 text-center text-sm font-medium">{{ monthLabel(month) }}</span>
          <Button
            variant="ghost"
            size="icon"
            class="size-7"
            title="Next month"
            @click="month = addMonths(month, 1)"
          >
            <ChevronRight />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            class="size-7"
            :disabled="later === null"
            title="Next month with files"
            @click="later && (month = later)"
          >
            <ChevronsRight />
          </Button>
        </div>
        <div class="grid grid-cols-7 gap-0.5 text-center">
          <span v-for="weekday in WEEKDAYS" :key="weekday" class="pb-1 text-xs text-muted-foreground">
            {{ weekday }}
          </span>
          <template v-for="week in weeks" :key="week[0]?.day">
            <button
              v-for="cell in week"
              :key="cell.day"
              type="button"
              class="relative flex size-9 flex-col items-center justify-center rounded-md text-sm tabular-nums"
              :class="cellClass(cell)"
              :title="dayTitle(cell.day)"
              @click="pick(cell.day)"
            >
              {{ cell.label }}
              <span
                v-if="counts.has(cell.day)"
                class="absolute bottom-1 size-1 rounded-full"
                :class="isEnd(cell.day) ? 'bg-primary-foreground' : 'bg-primary'"
              />
            </button>
          </template>
        </div>
        <div class="mt-2 flex items-center justify-between gap-3">
          <span class="text-xs text-muted-foreground">
            {{
              picking ? 'Click the last day, or close for one day' : 'Click a day, then another for a range'
            }}
          </span>
          <Button v-if="range" variant="ghost" size="sm" @click="range = null">Clear</Button>
        </div>
      </PopoverContent>
    </Popover>
    <Button
      v-if="range"
      variant="outline"
      size="icon"
      class="rounded-l-none"
      aria-label="Clear the date taken"
      @click="range = null"
    >
      <X />
    </Button>
  </div>
</template>
