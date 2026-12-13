import os from 'node:os';
import path from 'node:path';
import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UPLOAD_PART_BYTES } from '@vgen/shared';
import { MediaAssetEntity, MediaGroupEntity, MediaGroupItemEntity } from '@vgen/db';
import { TypedConfigService } from '../config/typed-config.service.js';
import { MediaGroupsController } from './media-groups.controller.js';
import { MediaGroupsRepository } from './media-groups.repository.js';
import { MediaGroupsService } from './media-groups.service.js';
import { MediaIngestService } from './media-ingest.service.js';
import { MediaUploadsController } from './media-uploads.controller.js';
import { MediaUploadsService, UPLOADS_OPTIONS, type UploadsOptions } from './media-uploads.service.js';
import { MediaController } from './media.controller.js';
import { MediaRepository } from './media.repository.js';
import { MediaService } from './media.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([MediaAssetEntity, MediaGroupEntity, MediaGroupItemEntity]),
    MulterModule.registerAsync({
      inject: [TypedConfigService],
      useFactory: (config: TypedConfigService) => ({
        // Uploads stream to disk (never buffered in memory) and are removed after ingest.
        dest: path.join(os.tmpdir(), 'vgen-uploads'),
        limits: { fileSize: config.get('MAX_UPLOAD_MB') * 1024 * 1024, files: 10 },
      }),
    }),
  ],
  controllers: [MediaUploadsController, MediaController, MediaGroupsController],
  providers: [
    MediaRepository,
    MediaIngestService,
    MediaService,
    MediaGroupsRepository,
    MediaGroupsService,
    MediaUploadsService,
    {
      provide: UPLOADS_OPTIONS,
      inject: [TypedConfigService],
      useFactory: (config: TypedConfigService): UploadsOptions => ({
        root: path.join(os.tmpdir(), 'vgen-upload-parts'),
        partSize: UPLOAD_PART_BYTES,
        maxBytes: config.get('MAX_UPLOAD_MB') * 1024 * 1024,
      }),
    },
  ],
  exports: [MediaService],
})
export class MediaModule {}
