import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationReturnType,
  type UseQueryReturnType,
} from '@tanstack/vue-query';
import type { CreateProductRequest, ProductDto, UpdateProductRequest } from '@vgen/shared';
import { toValue, type MaybeRefOrGetter } from 'vue';
import type { ApiRequestError } from '@/api/errors';
import { productsApi } from '@/api/products';
import { queryKeys } from './keys';

/** Every product, by name (few, small: one request). */
export const useProductsQuery = (
  enabled: MaybeRefOrGetter<boolean> = true,
): UseQueryReturnType<ProductDto[], ApiRequestError> =>
  useQuery({
    queryKey: queryKeys.products.all,
    queryFn: ({ signal }) => productsApi.list({ signal }),
    enabled: () => toValue(enabled),
  });

const useProductMutation = <TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
): UseMutationReturnType<TResult, ApiRequestError, TVariables, unknown> => {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.products.all }),
  });
};

export const useCreateProductMutation = () =>
  useProductMutation((request: CreateProductRequest) => productsApi.create(request));

export interface UpdateProductVariables {
  readonly id: string;
  readonly patch: UpdateProductRequest;
}

export const useUpdateProductMutation = () =>
  useProductMutation(({ id, patch }: UpdateProductVariables) => productsApi.update(id, patch));

export const useDeleteProductMutation = () => useProductMutation((id: string) => productsApi.remove(id));
