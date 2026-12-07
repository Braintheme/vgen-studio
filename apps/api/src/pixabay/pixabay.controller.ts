import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  MediaAssetDtoSchema,
  PixabayImportRequestSchema,
  PixabaySearchQuerySchema,
  PixabaySearchResponseSchema,
  PixabaySettingsDtoSchema,
  UpdatePixabaySettingsRequestSchema,
  type MediaAssetDto,
  type PixabaySearchResponse,
  type PixabaySettingsDto,
} from '@vgen/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { PixabayService } from './pixabay.service.js';

/** The Pixabay API key (Settings page). The key is never sent back, only its last characters. */
@ApiTags('settings')
@Controller('settings/pixabay')
export class PixabaySettingsController {
  constructor(private readonly pixabay: PixabayService) {}

  @Get()
  @ApiOkResponse({ standardSchema: PixabaySettingsDtoSchema })
  get(): Promise<PixabaySettingsDto> {
    return this.pixabay.getSettings();
  }

  /** Checks the key with Pixabay, then saves it. */
  @Put()
  @ApiOkResponse({ standardSchema: PixabaySettingsDtoSchema })
  update(
    @Body({ schema: UpdatePixabaySettingsRequestSchema })
    body: z.output<typeof UpdatePixabaySettingsRequestSchema>,
  ): Promise<PixabaySettingsDto> {
    return this.pixabay.updateSettings(body);
  }

  @Delete()
  @HttpCode(204)
  async remove(): Promise<void> {
    await this.pixabay.clearSettings();
  }
}

/** Free stock photos and videos from Pixabay: search, a quick look, import into the library. */
@ApiTags('pixabay')
@Controller('pixabay')
export class PixabayController {
  constructor(private readonly pixabay: PixabayService) {}

  @Get('search')
  @ApiOkResponse({ standardSchema: PixabaySearchResponseSchema })
  search(
    @Query({ schema: PixabaySearchQuerySchema }) query: z.output<typeof PixabaySearchQuerySchema>,
  ): Promise<PixabaySearchResponse> {
    return this.pixabay.search(query);
  }

  /** A video's lightest rendition, streamed through (Pixabay's CDN does not serve other sites well). */
  @Get('videos/:id/preview')
  async preview(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const aborted = new AbortController();
    req.on('close', () => {
      aborted.abort();
    });
    const file = await this.pixabay.openVideoPreview(id, aborted.signal);
    res.status(200);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    if (file.size > 0) res.setHeader('Content-Length', file.size);
    file.stream.on('error', () => res.destroy());
    file.stream.pipe(res);
  }

  /** Adds a photo or video to the library (once: a repeat returns the same file). */
  @Post('import')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: MediaAssetDtoSchema })
  import(
    @Body({ schema: PixabayImportRequestSchema }) body: z.output<typeof PixabayImportRequestSchema>,
  ): Promise<MediaAssetDto> {
    return this.pixabay.import(body);
  }
}
