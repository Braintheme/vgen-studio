import { Body, Controller, Delete, Get, HttpCode, Put } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  PixabaySettingsDtoSchema,
  UpdatePixabaySettingsRequestSchema,
  type PixabaySettingsDto,
} from '@vgen/shared';
import { z } from 'zod';
import { PixabaySettingsService } from './pixabay-settings.service.js';

/** The Pixabay API key (Settings page). The key is never sent back, only its last characters. */
@ApiTags('settings')
@Controller('settings/pixabay')
export class PixabaySettingsController {
  constructor(private readonly pixabay: PixabaySettingsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: PixabaySettingsDtoSchema })
  get(): Promise<PixabaySettingsDto> {
    return this.pixabay.get();
  }

  /** Checks the key with Pixabay, then saves it. */
  @Put()
  @ApiOkResponse({ standardSchema: PixabaySettingsDtoSchema })
  update(
    @Body({ schema: UpdatePixabaySettingsRequestSchema })
    body: z.output<typeof UpdatePixabaySettingsRequestSchema>,
  ): Promise<PixabaySettingsDto> {
    return this.pixabay.update(body);
  }

  @Delete()
  @HttpCode(204)
  async remove(): Promise<void> {
    await this.pixabay.clear();
  }
}
