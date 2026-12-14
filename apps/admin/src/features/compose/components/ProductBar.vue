<script setup lang="ts">
import { ExternalLink, Package, Pencil, Plus } from '@lucide/vue';
import type { ProductDto } from '@vgen/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { NO_PRODUCT_VALUE } from '@/features/compose/constants';

/** The product the video is made for, under the presets. */
defineProps<{
  products: readonly ProductDto[];
  selected: ProductDto | null;
}>();

const emit = defineEmits<{ select: [id: string | null]; add: []; edit: [] }>();

const onSelect = (value: unknown): void => {
  emit('select', typeof value === 'string' && value !== NO_PRODUCT_VALUE ? value : null);
};
</script>

<template>
  <Card class="py-3">
    <CardContent class="flex flex-wrap items-center gap-2 px-4">
      <Package class="size-4 text-muted-foreground" />
      <Select :model-value="selected?.id ?? NO_PRODUCT_VALUE" @update:model-value="onSelect">
        <SelectTrigger class="min-w-48 flex-1 sm:max-w-96" aria-label="Product">
          <SelectValue>
            <span class="truncate">{{ selected?.name ?? 'No product' }}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem :value="NO_PRODUCT_VALUE">No product</SelectItem>
          <SelectItem v-for="product in products" :key="product.id" :value="product.id">
            {{ product.name }}
          </SelectItem>
        </SelectContent>
      </Select>
      <a
        v-if="selected?.url"
        :href="selected.url"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        :aria-label="`Open the page of ${selected.name}`"
      >
        {{ selected.price || 'Page' }}
        <ExternalLink class="size-3.5" />
      </a>
      <span v-else-if="selected?.price" class="text-sm text-muted-foreground">{{ selected.price }}</span>
      <div class="ml-auto flex flex-wrap justify-end gap-2">
        <Button v-if="selected" variant="outline" size="sm" @click="emit('edit')">
          <Pencil data-icon="inline-start" />
          Edit product
        </Button>
        <Button variant="outline" size="sm" @click="emit('add')">
          <Plus data-icon="inline-start" />
          Add product
        </Button>
      </div>
    </CardContent>
  </Card>
</template>
