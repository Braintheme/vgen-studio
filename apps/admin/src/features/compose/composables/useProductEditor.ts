import type { ProductDto } from '@vgen/shared';
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useConfirm } from '@/composables/useConfirm';
import { useNotify } from '@/composables/useNotify';
import {
  useCreateProductMutation,
  useDeleteProductMutation,
  useUpdateProductMutation,
} from '@/queries/products';
import type { ProductDraft } from '@/features/compose/types';

export interface ProductEditorDeps {
  /** The video's product id (`null`: none). */
  readonly currentId: () => string | null;
  /** Sets the video's product. */
  readonly select: (id: string | null) => void;
}

export interface ProductEditorState {
  readonly busy: ComputedRef<boolean>;
  /** The product dialog, and the product it edits (null: a new one). */
  readonly dialogOpen: Ref<boolean>;
  readonly editing: Readonly<Ref<ProductDto | null>>;
  readonly add: () => void;
  readonly edit: (product: ProductDto) => void;
  readonly save: (draft: ProductDraft) => Promise<void>;
  readonly remove: () => Promise<void>;
}

/** The owner's list of products, added, edited and deleted from the editor's product bar. */
export const useProductEditor = (deps: ProductEditorDeps): ProductEditorState => {
  const notify = useNotify();
  const confirm = useConfirm();
  const createMutation = useCreateProductMutation();
  const updateMutation = useUpdateProductMutation();
  const deleteMutation = useDeleteProductMutation();
  const dialogOpen = ref(false);
  const editing = ref<ProductDto | null>(null);

  const openDialog = (product: ProductDto | null): void => {
    editing.value = product;
    dialogOpen.value = true;
  };

  return {
    busy: computed(
      () =>
        createMutation.isPending.value || updateMutation.isPending.value || deleteMutation.isPending.value,
    ),
    dialogOpen,
    editing,
    add: () => {
      openDialog(null);
    },
    edit: (product) => {
      openDialog(product);
    },
    save: async (draft) => {
      const product = editing.value;
      try {
        if (product) await updateMutation.mutateAsync({ id: product.id, patch: draft });
        // A new product is added to make a video for it: pick it at once.
        else deps.select((await createMutation.mutateAsync(draft)).id);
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
        description:
          'It leaves the list of products. Videos made for it stay; their editor shows "Deleted product".',
        confirmLabel: 'Delete product',
        tone: 'destructive',
      });
      if (!confirmed) return;
      try {
        await deleteMutation.mutateAsync(product.id);
        if (deps.currentId() === product.id) deps.select(null);
        dialogOpen.value = false;
        notify.success('Product deleted', product.name);
      } catch (error) {
        notify.error('Could not delete the product', error);
      }
    },
  };
};
