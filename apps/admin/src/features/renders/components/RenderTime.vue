<script setup lang="ts">
import { Clock } from '@lucide/vue';
import type { RenderJobDto } from '@vgen/shared';
import { computed } from 'vue';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatDateTime } from '@/lib/format';
import { formatElapsed, renderSeconds } from '@/lib/render-time';

/** How long a finished render took; nothing for the others. */
const props = defineProps<{ render: RenderJobDto }>();

const seconds = computed(() => renderSeconds(props.render));
</script>

<template>
  <Tooltip v-if="seconds !== null">
    <TooltipTrigger as-child>
      <span
        class="inline-flex items-center gap-1.5 text-sm whitespace-nowrap tabular-nums text-muted-foreground"
        tabindex="0"
      >
        <Clock class="size-3.5 shrink-0" /> {{ formatElapsed(seconds) }}
      </span>
    </TooltipTrigger>
    <TooltipContent>
      <p>Rendered in {{ formatElapsed(seconds) }}, without the wait in the queue</p>
      <p v-if="render.startedAt">Started: {{ formatDateTime(render.startedAt) }}</p>
      <p v-if="render.finishedAt">Finished: {{ formatDateTime(render.finishedAt) }}</p>
    </TooltipContent>
  </Tooltip>
</template>
