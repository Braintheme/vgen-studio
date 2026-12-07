import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module.js';
import { PixabayClient } from './pixabay.client.js';
import { PixabaySettingsController } from './pixabay.controller.js';
import { PixabayProvider } from './pixabay.provider.js';
import { PixabaySettingsService } from './pixabay-settings.service.js';

/** Pixabay: its API key (Settings) and the stock source the stock module searches and imports from. */
@Module({
  imports: [SettingsModule],
  controllers: [PixabaySettingsController],
  providers: [PixabayClient, PixabaySettingsService, PixabayProvider],
  exports: [PixabayProvider],
})
export class PixabayModule {}
