<script setup lang="ts">
import ErrorState from '@/components/common/ErrorState.vue';
import ProductBar from '@/features/compose/components/ProductBar.vue';
import ProductDialog from '@/features/compose/components/ProductDialog.vue';
import type { ComposeProductState } from '@/features/compose/composables/useComposeProduct';

/** The video's product, on templates that have one: the bar and the dialog that edits products. */
const props = defineProps<{
  product: ComposeProductState;
}>();

const { dialogOpen } = props.product.editor;
</script>

<template>
  <ErrorState
    v-if="product.error.value"
    title="Could not load the products"
    :message="product.error.value.message"
    :retrying="product.retrying.value"
    @retry="product.retry"
  />
  <ProductBar
    v-else
    :products="product.products.value"
    :selected-id="product.selectedId.value"
    :selected="product.selected.value"
    :missing="product.missing.value"
    :loading="product.loading.value"
    @select="product.select"
    @add="product.editor.add"
    @edit="product.edit"
  />
  <ProductDialog
    v-model:open="dialogOpen"
    :product="product.editor.editing.value"
    :busy="product.editor.busy.value"
    @save="product.editor.save"
    @remove="product.editor.remove"
  />
</template>
