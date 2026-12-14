<script setup lang="ts">
import { Copy, Download, Ellipsis, LoaderCircle, Pencil, Sparkles, Trash2 } from '@lucide/vue';
import type { ProjectDto } from '@vgen/shared';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { routeTo } from '@/lib/routes';

defineProps<{
  project: ProjectDto;
  busy: boolean;
  /** Its finished file is being looked up. */
  downloading: boolean;
  /** Some project's file is being looked up (one download at a time). */
  downloadBusy: boolean;
}>();

const emit = defineEmits<{
  download: [project: ProjectDto];
  render: [project: ProjectDto];
  duplicate: [project: ProjectDto];
  remove: [project: ProjectDto];
}>();
</script>

<template>
  <div class="flex items-center justify-end gap-1">
    <Button
      v-if="project.lastRender?.status === 'done'"
      variant="outline"
      size="sm"
      :disabled="busy || downloadBusy"
      :aria-label="`Download ${project.name}`"
      @click="emit('download', project)"
    >
      <LoaderCircle v-if="downloading" class="animate-spin" />
      <Download v-else />
      <span class="hidden md:inline">Download</span>
    </Button>
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="ghost" size="icon" class="size-8" :disabled="busy" aria-label="Project actions">
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-40">
        <DropdownMenuItem as-child>
          <RouterLink :to="routeTo.project(project.id)"><Pencil /> Open</RouterLink>
        </DropdownMenuItem>
        <DropdownMenuItem @select="emit('render', project)"><Sparkles /> Render</DropdownMenuItem>
        <DropdownMenuItem @select="emit('duplicate', project)"><Copy /> Duplicate</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" @select="emit('remove', project)"
          ><Trash2 /> Delete</DropdownMenuItem
        >
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
