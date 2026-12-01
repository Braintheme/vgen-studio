// `make media-thumbnails`: adds the small grid thumbnail to photos and videos uploaded before
// thumbnails existed. Idempotent: files that already have one are skipped.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { MediaService } from '../media/media.service.js';

const PROGRESS_EVERY = 50;

const logger = new Logger('Thumbnails');
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
try {
  const { added, failed } = await app.get(MediaService).addMissingThumbnails((done, total) => {
    if (done % PROGRESS_EVERY === 0 || done === total) logger.log(`${String(done)} / ${String(total)}`);
  });
  logger.log(`thumbnails added: ${String(added)}, failed: ${String(failed)}`);
} finally {
  await app.close();
}
