import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationReturnType,
  type UseQueryReturnType,
} from '@tanstack/vue-query';
import type {
  MediaAssetDto,
  PixabayImportRequest,
  PixabaySearchQuery,
  PixabaySearchResponse,
} from '@vgen/shared';
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import type { ApiRequestError } from '@/api/errors';
import { pixabayApi } from '@/api/pixabay';
import { queryKeys } from './keys';

/** One page of Pixabay results; the previous page stays on screen while the next loads. */
export const usePixabaySearchQuery = (
  query: MaybeRefOrGetter<PixabaySearchQuery>,
  enabled: MaybeRefOrGetter<boolean>,
): UseQueryReturnType<PixabaySearchResponse, ApiRequestError> =>
  useQuery({
    queryKey: computed(() => queryKeys.pixabay.search(toValue(query))),
    queryFn: ({ signal }) => pixabayApi.search(toValue(query), { signal }),
    enabled: () => toValue(enabled),
    placeholderData: keepPreviousData,
    // The API caches Pixabay's answers for a day; a few minutes here is plenty.
    staleTime: 5 * 60_000,
    retry: false,
  });

/** Imports land in the library; search results then show them as imported. */
export const usePixabayImportMutation = (): UseMutationReturnType<
  MediaAssetDto,
  ApiRequestError,
  PixabayImportRequest,
  unknown
> => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: PixabayImportRequest) => pixabayApi.import(request),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.media.libraryAll });
      void client.invalidateQueries({ queryKey: queryKeys.pixabay.all });
    },
  });
};
