import { z } from 'zod';

/** The Pixabay integration as the admin sees it: the key itself never leaves the server. */
export const PixabaySettingsDtoSchema = z.object({
  configured: z.boolean(),
  /** The key's last four characters, to tell keys apart (null when none is set). */
  apiKeyHint: z.string().nullable(),
  updatedAt: z.iso.datetime().nullable(),
});
export type PixabaySettingsDto = z.infer<typeof PixabaySettingsDtoSchema>;

/** App-wide settings, one group per integration. */
export const AppSettingsDtoSchema = z.object({
  pixabay: PixabaySettingsDtoSchema,
});
export type AppSettingsDto = z.infer<typeof AppSettingsDtoSchema>;

export const UpdatePixabaySettingsRequestSchema = z.object({
  /** Checked with Pixabay before it is saved. */
  apiKey: z.string().trim().min(8).max(200),
});
export type UpdatePixabaySettingsRequest = z.infer<typeof UpdatePixabaySettingsRequestSchema>;
