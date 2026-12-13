// `make media-capture-dates`: reads the date taken (EXIF, video tags) of photos and videos
// uploaded before it was read on upload. Idempotent: a file is read once, also without a date.
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { MediaService } from '../media/media.service.js';

const PROGRESS_EVERY = 50;

const logger = new Logger('CaptureDates');
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
try {
  const { dated, undated, failed } = await app.get(MediaService).addMissingCaptureDates((done, total) => {
    if (done % PROGRESS_EVERY === 0 || done === total) logger.log(`${String(done)} / ${String(total)}`);
  });
  logger.log(`date taken: ${String(dated)} files, no date: ${String(undated)}, failed: ${String(failed)}`);
} finally {
  await app.close();
}
