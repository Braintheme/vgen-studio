<script setup lang="ts">
import ProductBar from '@/features/compose/components/ProductBar.vue';
import ProductDialog from '@/features/compose/components/ProductDialog.vue';
import type { ComposeProductState } from '@/features/compose/composables/useComposeProduct';

/** The video's product, on templates that have one: the bar and the dialog that edits products. */
const props = defineProps<{
  product: ComposeProductState;
}>();

const { dialogOpen } = props.product;
</script>

<template>
  <ProductBar
    :products="product.products.value"
    :selected="product.selected.value"
    @select="product.select"
    @add="product.add"
    @edit="product.edit"
  />
  <ProductDialog
    v-model:open="dialogOpen"
    :product="product.editing.value"
    :busy="product.busy.value"
    @save="product.save"
    @remove="product.remove"
  />
</template>
