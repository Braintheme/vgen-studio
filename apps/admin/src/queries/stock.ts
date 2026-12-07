import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type UseInfiniteQueryReturnType,
  type UseMutationReturnType,
  type UseQueryReturnType,
} from '@tanstack/vue-query';
import type {
  MediaAssetDto,
  StockImportRequest,
  StockProviderId,
  StockSearchQuery,
  StockSearchResponse,
} from '@vgen/shared';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import type { ApiRequestError } from '@/api/errors';
import { stockApi } from '@/api/stock';
import { queryKeys, type StockInfiniteQuery } from './keys';

/** The API caches the services' answers for a day; a few minutes here is plenty. */
const STALE_MS = 5 * 60_000;

/** One page of results; the previous page stays on screen while the next loads. */
export const useStockSearchQuery = (
  provider: MaybeRefOrGetter<StockProviderId>,
  query: MaybeRefOrGetter<StockSearchQuery>,
  enabled: MaybeRefOrGetter<boolean>,
): UseQueryReturnType<StockSearchResponse, ApiRequestError> =>
  useQuery({
    queryKey: computed(() => queryKeys.stock.search(toValue(provider), toValue(query))),
    queryFn: ({ signal }) => stockApi.search(toValue(provider), toValue(query), { signal }),
    enabled: () => toValue(enabled),
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
    retry: false,
  });

/** Results as one growing list from `startPage` on ("Load more", then on scroll). */
export const useStockSearchInfiniteQuery = (
  provider: MaybeRefOrGetter<StockProviderId>,
  query: MaybeRefOrGetter<StockInfiniteQuery>,
  enabled: MaybeRefOrGetter<boolean>,
  startPage: MaybeRefOrGetter<number>,
): UseInfiniteQueryReturnType<InfiniteData<StockSearchResponse, number>, ApiRequestError> =>
  useInfiniteQuery({
    queryKey: computed(() => queryKeys.stock.infinite(toValue(provider), toValue(query), toValue(startPage))),
    queryFn: ({ pageParam, signal }) =>
      stockApi.search(toValue(provider), { ...toValue(query), page: pageParam }, { signal }),
    initialPageParam: computed(() => toValue(startPage)),
    getNextPageParam: (last: StockSearchResponse) => (last.hasMore ? last.page + 1 : undefined),
    enabled: computed(() => toValue(enabled)),
    staleTime: STALE_MS,
    retry: false,
  });

export interface StockImportVariables {
  readonly provider: StockProviderId;
  readonly request: StockImportRequest;
}

/** Imports land in the library; search results then show whole files as imported. */
export const useStockImportMutation = (): UseMutationReturnType<
  MediaAssetDto,
  ApiRequestError,
  StockImportVariables,
  unknown
> => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ provider, request }: StockImportVariables) => stockApi.import(provider, request),
    onSuccess: (_asset, { provider }) => {
      void client.invalidateQueries({ queryKey: queryKeys.media.libraryAll });
      void client.invalidateQueries({ queryKey: queryKeys.stock.provider(provider) });
    },
  });
};
