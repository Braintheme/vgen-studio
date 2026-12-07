import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationReturnType,
  type UseQueryReturnType,
} from '@tanstack/vue-query';
import type { PixabaySettingsDto, UpdatePixabaySettingsRequest } from '@vgen/shared';
import type { ApiRequestError } from '@/api/errors';
import { settingsApi } from '@/api/settings';
import { queryKeys } from './keys';

export const usePixabaySettingsQuery = (): UseQueryReturnType<PixabaySettingsDto, ApiRequestError> =>
  useQuery({
    queryKey: queryKeys.settings.pixabay,
    queryFn: ({ signal }) => settingsApi.pixabay({ signal }),
  });

/** A new key changes what searches return (or whether they work): drop cached results too. */
const useAfterKeyChange = (): (() => Promise<void>) => {
  const client = useQueryClient();
  return async () => {
    client.removeQueries({ queryKey: queryKeys.stock.provider('pixabay') });
    await client.invalidateQueries({ queryKey: queryKeys.settings.pixabay });
  };
};

export const useUpdatePixabaySettingsMutation = (): UseMutationReturnType<
  PixabaySettingsDto,
  ApiRequestError,
  UpdatePixabaySettingsRequest,
  unknown
> =>
  useMutation({
    mutationFn: (request: UpdatePixabaySettingsRequest) => settingsApi.updatePixabay(request),
    onSuccess: useAfterKeyChange(),
  });

export const useClearPixabaySettingsMutation = (): UseMutationReturnType<
  void,
  ApiRequestError,
  void,
  unknown
> =>
  useMutation({
    mutationFn: () => settingsApi.clearPixabay(),
    onSuccess: useAfterKeyChange(),
  });
