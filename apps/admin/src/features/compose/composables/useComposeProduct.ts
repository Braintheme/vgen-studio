import { PRODUCT_PATH, type ProductDto } from '@vgen/shared';
import { computed, type ComputedRef } from 'vue';
import { widgetAt } from '@/lib/schema-form';
import { valueAtPath } from '@/lib/utils';
import type { ApiRequestError } from '@/queries/errors';
import { useProductsQuery } from '@/queries/products';
import type { SettingsValues } from './useComposeForm';
import { useProductEditor, type ProductEditorState } from './useProductEditor';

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
  /** The id the video holds (`null`: none), also when that product is gone. */
  readonly selectedId: ComputedRef<string | null>;
  /** The video's product; null when none is picked, it was deleted or the list is not in. */
  readonly selected: ComputedRef<ProductDto | null>;
  /** The video holds a product that was deleted (the list is loaded and lacks it). */
  readonly missing: ComputedRef<boolean>;
  readonly loading: ComputedRef<boolean>;
  /** The list could not be loaded and nothing is cached (a failed refresh keeps the list). */
  readonly error: ComputedRef<ApiRequestError | null>;
  readonly retrying: ComputedRef<boolean>;
  readonly retry: () => void;
  readonly select: (id: string | null) => void;
  /** Opens the video's product in the product dialog. */
  readonly edit: () => void;
  /** Adding, editing and deleting products. */
  readonly editor: ProductEditorState;
}

/**
 * The product the video is made for, on templates that have one: kept with the video's content
 * (`PRODUCT_PATH`), picked from the owner's products.
 */
export const useComposeProduct = (deps: ComposeProductDeps): ComposeProductState => {
  const enabled = widgetAt(deps.schema, PRODUCT_PATH) === 'product';
  const query = useProductsQuery(enabled);

  const products = computed<readonly ProductDto[]>(() => query.data.value ?? []);
  const selectedId = computed(() => {
    const id = valueAtPath(deps.values, PRODUCT_PATH);
    return typeof id === 'string' ? id : null;
  });
  const selected = computed(() => products.value.find((product) => product.id === selectedId.value) ?? null);
  const select = (id: string | null): void => {
    deps.setFieldValue(PRODUCT_PATH, id);
  };
  const editor = useProductEditor({ currentId: () => selectedId.value, select });

  return {
    enabled,
    products,
    selectedId,
    selected,
    missing: computed(() => query.data.value !== undefined && selectedId.value !== null && !selected.value),
    loading: computed(() => query.isLoading.value),
    error: computed(() => (query.data.value === undefined ? query.error.value : null)),
    retrying: computed(() => query.isFetching.value),
    retry: () => {
      void query.refetch();
    },
    select,
    edit: () => {
      if (selected.value) editor.edit(selected.value);
    },
    editor,
  };
};
