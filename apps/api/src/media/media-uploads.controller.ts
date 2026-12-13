import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateUploadRequestSchema, UploadDtoSchema, type UploadDto } from '@vgen/shared';
import type { Request } from 'express';
import { z } from 'zod';
import { UnsupportedMediaError } from '../common/errors.js';
import { MediaUploadsService } from './media-uploads.service.js';

/**
 * Uploads in parts, for large files and for access through a proxy (Cloudflare: at most 100 MB
 * a request). Start, send every part, complete, then read the status until `done` or `failed`.
 * `POST /media` stays for small files and scripts.
 */
@ApiTags('media')
@Controller('media/uploads')
export class MediaUploadsController {
  constructor(private readonly uploads: MediaUploadsService) {}

  @Post()
  @ApiCreatedResponse({ standardSchema: UploadDtoSchema })
  create(
    @Body({ schema: CreateUploadRequestSchema }) body: z.output<typeof CreateUploadRequestSchema>,
  ): Promise<UploadDto> {
    return this.uploads.create(body);
  }

  /** One part, as the raw request body (`application/octet-stream`); sending it again replaces it. */
  @Put(':id/parts/:index')
  @HttpCode(204)
  @ApiConsumes('application/octet-stream')
  @ApiBody({ schema: { type: 'string', format: 'binary' } })
  async putPart(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('index', ParseIntPipe) index: number,
    @Req() req: Request,
  ): Promise<void> {
    if (!req.is('application/octet-stream')) {
      throw new UnsupportedMediaError('Send a part as application/octet-stream');
    }
    const length = req.headers['content-length'];
    await this.uploads.putPart(id, index, req, length === undefined ? null : Number(length));
  }

  /** All parts are in: the file is assembled and processed in the background. */
  @Post(':id/complete')
  @HttpCode(202)
  @ApiAcceptedResponse({ standardSchema: UploadDtoSchema })
  complete(@Param('id', ParseUUIDPipe) id: string): Promise<UploadDto> {
    return this.uploads.complete(id);
  }

  @Get(':id')
  @ApiOkResponse({ standardSchema: UploadDtoSchema })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<UploadDto> {
    return this.uploads.get(id);
  }

  /** Drops an unfinished upload and its parts. */
  @Delete(':id')
  @HttpCode(204)
  async cancel(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.uploads.cancel(id);
  }
}
