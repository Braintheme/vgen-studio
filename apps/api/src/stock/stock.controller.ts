import { Body, Controller, Get, HttpCode, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  MediaAssetDtoSchema,
  StockImportRequestSchema,
  StockProviderIdSchema,
  StockSearchQuerySchema,
  StockSearchResponseSchema,
  type MediaAssetDto,
  type StockProviderId,
  type StockSearchResponse,
} from '@vgen/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { StockService } from './stock.service.js';

const StockIdSchema = z.string().regex(/^[\w-]{1,64}$/);

/** Free stock photos and videos (Pixabay): search, a seekable video preview, import into the library. */
@ApiTags('stock')
@Controller('stock/:provider')
export class StockController {
  constructor(private readonly stock: StockService) {}

  @Get('search')
  @ApiOkResponse({ standardSchema: StockSearchResponseSchema })
  search(
    @Param('provider', { schema: StockProviderIdSchema }) provider: StockProviderId,
    @Query({ schema: StockSearchQuerySchema }) query: z.output<typeof StockSearchQuerySchema>,
  ): Promise<StockSearchResponse> {
    return this.stock.search(provider, query);
  }

  /** A video's light rendition, cached by the API; supports `Range` (seeking). */
  @Get('videos/:id/preview')
  async preview(
    @Param('provider', { schema: StockProviderIdSchema }) provider: StockProviderId,
    @Param('id', { schema: StockIdSchema }) id: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.stock.openPreview(provider, id, req.headers.range);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    if (file.range) {
      res.status(206);
      res.setHeader(
        'Content-Range',
        `bytes ${String(file.range.start)}-${String(file.range.end)}/${String(file.size)}`,
      );
      res.setHeader('Content-Length', file.range.end - file.range.start + 1);
    } else {
      res.status(200);
      res.setHeader('Content-Length', file.size);
    }
    file.stream.on('error', () => res.destroy());
    file.stream.pipe(res);
  }

  /** Adds a photo or video to the library: the whole file (once) or a part of a video. */
  @Post('import')
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: MediaAssetDtoSchema })
  import(
    @Param('provider', { schema: StockProviderIdSchema }) provider: StockProviderId,
    @Body({ schema: StockImportRequestSchema }) body: z.output<typeof StockImportRequestSchema>,
  ): Promise<MediaAssetDto> {
    return this.stock.import(provider, body);
  }
}
