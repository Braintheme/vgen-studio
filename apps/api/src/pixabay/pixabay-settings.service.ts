import { Injectable } from '@nestjs/common';
import type { PixabaySettingsDto, UpdatePixabaySettingsRequest } from '@vgen/shared';
import { z } from 'zod';
import { ConflictError } from '../common/errors.js';
import { SettingsStore } from '../settings/settings.store.js';
import { PixabayClient } from './pixabay.client.js';

/** The `pixabay` settings group. */
const SETTINGS_KEY = 'pixabay';
const PixabaySettingsSchema = z.object({ apiKey: z.string().min(1) });

/** The Pixabay API key: saved once Pixabay accepts it; only its end is ever shown. */
@Injectable()
export class PixabaySettingsService {
  constructor(
    private readonly client: PixabayClient,
    private readonly settings: SettingsStore,
  ) {}

  async get(): Promise<PixabaySettingsDto> {
    const stored = await this.settings.get(SETTINGS_KEY, PixabaySettingsSchema);
    return {
      configured: stored !== null,
      apiKeyHint: stored ? stored.value.apiKey.slice(-4) : null,
      updatedAt: stored ? stored.updatedAt.toISOString() : null,
    };
  }

  async update(request: UpdatePixabaySettingsRequest): Promise<PixabaySettingsDto> {
    await this.client.verifyKey(request.apiKey);
    await this.settings.set(SETTINGS_KEY, { apiKey: request.apiKey });
    return this.get();
  }

  async clear(): Promise<void> {
    await this.settings.delete(SETTINGS_KEY);
  }

  async requireKey(): Promise<string> {
    const stored = await this.settings.get(SETTINGS_KEY, PixabaySettingsSchema);
    if (!stored) throw new ConflictError('Pixabay is not set up: add the API key in Settings');
    return stored.value.apiKey;
  }
}
