<script setup lang="ts">
import {
  CreateProductRequestSchema,
  MAX_PRODUCT_NAME,
  MAX_PRODUCT_NOTES,
  MAX_PRODUCT_PRICE,
  type ProductDto,
} from '@vgen/shared';
import { computed, reactive, watch } from 'vue';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { ProductDraft } from '@/features/compose/types';

/** Adds a product, or edits / deletes one. */
const props = defineProps<{
  /** Null: a new product. */
  product: ProductDto | null;
  busy: boolean;
}>();

const emit = defineEmits<{ save: [draft: ProductDraft]; remove: [] }>();
const open = defineModel<boolean>('open', { required: true });

const EMPTY: ProductDraft = { name: '', price: '', url: '', notes: '' };
const form = reactive<ProductDraft>({ ...EMPTY });
watch(open, (isOpen) => {
  if (!isOpen) return;
  const { name, price, url, notes } = props.product ?? EMPTY;
  Object.assign(form, { name, price, url, notes });
});

const parsed = computed(() => CreateProductRequestSchema.safeParse({ ...form, url: form.url.trim() }));
/** A blank name only keeps the button off; a wrong link needs a word. */
const urlError = computed(
  () => parsed.value.error?.issues.find((issue) => issue.path[0] === 'url') !== undefined,
);

const submit = (): void => {
  if (parsed.value.success) emit('save', parsed.value.data);
};
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ product ? 'Edit product' : 'Add product' }}</DialogTitle>
        <DialogDescription
          >What you sell. Pick it in a marketing template to make a video for it.</DialogDescription
        >
      </DialogHeader>
      <form id="product-form" class="grid gap-3" @submit.prevent="submit">
        <label class="grid gap-1.5 text-sm">
          <span class="font-medium">Name</span>
          <Input v-model="form.name" :maxlength="MAX_PRODUCT_NAME" placeholder="Gentle Habit Tracker" />
        </label>
        <div class="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <label class="grid content-start gap-1.5 text-sm">
            <span class="font-medium">Price</span>
            <Input v-model="form.price" :maxlength="MAX_PRODUCT_PRICE" placeholder="$9.50" />
          </label>
          <label class="grid content-start gap-1.5 text-sm">
            <span class="font-medium">Link</span>
            <Input v-model="form.url" :aria-invalid="urlError" placeholder="https://…" />
            <span v-if="urlError" class="text-xs text-destructive">Enter a full link: https://…</span>
          </label>
        </div>
        <label class="grid gap-1.5 text-sm">
          <span class="font-medium">Notes</span>
          <Textarea
            v-model="form.notes"
            :maxlength="MAX_PRODUCT_NOTES"
            class="max-h-72 min-h-40"
            placeholder="Who it is for, what is inside, video ideas, what not to say"
          />
        </label>
      </form>
      <DialogFooter>
        <Button
          v-if="product"
          variant="ghost"
          class="text-destructive sm:mr-auto"
          :disabled="busy"
          @click="emit('remove')"
        >
          Delete
        </Button>
        <Button variant="outline" @click="open = false">Cancel</Button>
        <Button type="submit" form="product-form" :disabled="!parsed.success || busy">
          {{ product ? 'Save' : 'Add product' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
