<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import type { ProjectNeighborsDto } from '@vgen/shared';
import { Button } from '@/components/ui/button';
import { routeTo } from '@/lib/routes';

/** Prev / Next between projects (the list's order: newest first), to review one after another. */
defineProps<{
  neighbors: ProjectNeighborsDto;
}>();
</script>

<template>
  <nav class="flex items-center justify-between gap-1 text-sm" aria-label="Neighbouring projects">
    <Button v-if="neighbors.previous" variant="ghost" size="sm" as-child>
      <RouterLink
        :to="routeTo.project(neighbors.previous.id)"
        :title="`Previous (←): ${neighbors.previous.name}`"
      >
        <ChevronLeft /> Prev
      </RouterLink>
    </Button>
    <Button v-else variant="ghost" size="sm" disabled><ChevronLeft /> Prev</Button>
    <span class="px-1 tabular-nums text-muted-foreground"
      >{{ neighbors.position }} / {{ neighbors.total }}</span
    >
    <Button v-if="neighbors.next" variant="ghost" size="sm" as-child>
      <RouterLink :to="routeTo.project(neighbors.next.id)" :title="`Next (→): ${neighbors.next.name}`">
        Next <ChevronRight />
      </RouterLink>
    </Button>
    <Button v-else variant="ghost" size="sm" disabled>Next <ChevronRight /></Button>
  </nav>
</template>
