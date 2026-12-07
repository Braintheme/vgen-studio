import {
  PixabaySettingsDtoSchema,
  type PixabaySettingsDto,
  type UpdatePixabaySettingsRequest,
} from '@vgen/shared';
import { deleteResource, getJson, http, type RequestOptions } from './http';

/** App settings, one group per integration. API keys are never read back, only their ending. */
export const settingsApi = {
  pixabay: (options: RequestOptions = {}): Promise<PixabaySettingsDto> =>
    getJson(PixabaySettingsDtoSchema, '/settings/pixabay', { signal: options.signal }),

  updatePixabay: async (request: UpdatePixabaySettingsRequest): Promise<PixabaySettingsDto> =>
    PixabaySettingsDtoSchema.parse((await http.put<unknown>('/settings/pixabay', request)).data),

  clearPixabay: (): Promise<void> => deleteResource('/settings/pixabay'),
};
