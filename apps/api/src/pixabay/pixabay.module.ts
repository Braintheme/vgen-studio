import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { PixabayClient } from './pixabay.client.js';
import { PixabayController, PixabaySettingsController } from './pixabay.controller.js';
import { PixabayService } from './pixabay.service.js';

@Module({
  imports: [SettingsModule, MediaModule],
  controllers: [PixabaySettingsController, PixabayController],
  providers: [PixabayClient, PixabayService],
})
export class PixabayModule {}
