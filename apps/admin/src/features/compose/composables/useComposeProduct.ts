import { PRODUCT_PATH, type ProductDto } from '@vgen/shared';
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useConfirm } from '@/composables/useConfirm';
import { useNotify } from '@/composables/useNotify';
import { widgetAt } from '@/lib/schema-form';
import { valueAtPath } from '@/lib/utils';
import {
  useCreateProductMutation,
  useDeleteProductMutation,
  useProductsQuery,
  useUpdateProductMutation,
} from '@/queries/products';
import type { ProductDraft } from '@/features/compose/types';
import type { SettingsValues } from './useComposeForm';

export interface ComposeProductDeps {
  /** JSON Schema of the settings: whether the template asks for a product. */
  readonly schema: Readonly<Record<string, unknown>>;
  readonly values: Readonly<SettingsValues>;
  readonly setFieldValue: (path: string, value: unknown) => void;
}

export interface ComposeProductState {
  /** False for templates without a product (`productField`): nothing else here is used. */
  readonly enabled: boolean;
  readonly products: ComputedRef<readonly ProductDto[]>;
  /** The video's product; null when none is picked or it was deleted. */
  readonly selected: ComputedRef<ProductDto | null>;
  readonly busy: ComputedRef<boolean>;
  /** The product dialog, and the product it edits (null: a new one). */
  readonly dialogOpen: Ref<boolean>;
  readonly editing: Readonly<Ref<ProductDto | null>>;
  readonly select: (id: string | null) => void;
  readonly add: () => void;
  readonly edit: () => void;
  readonly save: (draft: ProductDraft) => Promise<void>;
  readonly remove: () => Promise<void>;
}

/**
 * The product the video is made for, on templates that have one: kept with the video's content
 * (`PRODUCT_PATH`), picked from the owner's products, which are added and edited right here.
 */
export const useComposeProduct = (deps: ComposeProductDeps): ComposeProductState => {
  const enabled = widgetAt(deps.schema, PRODUCT_PATH) === 'product';
  const notify = useNotify();
  const confirm = useConfirm();
  const query = useProductsQuery(enabled);
  const createMutation = useCreateProductMutation();
  const updateMutation = useUpdateProductMutation();
  const deleteMutation = useDeleteProductMutation();

  const products = computed<readonly ProductDto[]>(() => query.data.value ?? []);
  const selected = computed(() => {
    const id = valueAtPath(deps.values, PRODUCT_PATH);
    return products.value.find((product) => product.id === id) ?? null;
  });
  const dialogOpen = ref(false);
  const editing = ref<ProductDto | null>(null);

  const select = (id: string | null): void => {
    deps.setFieldValue(PRODUCT_PATH, id);
  };
  const openDialog = (product: ProductDto | null): void => {
    editing.value = product;
    dialogOpen.value = true;
  };

  return {
    enabled,
    products,
    selected,
    busy: computed(
      () =>
        createMutation.isPending.value || updateMutation.isPending.value || deleteMutation.isPending.value,
    ),
    dialogOpen,
    editing,
    select,
    add: () => {
      openDialog(null);
    },
    edit: () => {
      if (selected.value) openDialog(selected.value);
    },
    save: async (draft) => {
      const product = editing.value;
      try {
        if (product) await updateMutation.mutateAsync({ id: product.id, patch: draft });
        // A new product is added to make a video for it: pick it at once.
        else select((await createMutation.mutateAsync(draft)).id);
        dialogOpen.value = false;
        notify.success(product ? 'Product saved' : 'Product added', draft.name);
      } catch (error) {
        notify.error('Could not save the product', error);
      }
    },
    remove: async () => {
      const product = editing.value;
      if (!product) return;
      const confirmed = await confirm({
        title: `Delete "${product.name}"?`,
        description: 'It leaves the list of products. Videos made for it stay.',
        confirmLabel: 'Delete product',
        tone: 'destructive',
      });
      if (!confirmed) return;
      try {
        await deleteMutation.mutateAsync(product.id);
        if (valueAtPath(deps.values, PRODUCT_PATH) === product.id) select(null);
        dialogOpen.value = false;
        notify.success('Product deleted', product.name);
      } catch (error) {
        notify.error('Could not delete the product', error);
      }
    },
  };
};
