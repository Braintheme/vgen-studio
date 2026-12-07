import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { PixabayModule } from '../pixabay/pixabay.module.js';
import { PixabayProvider } from '../pixabay/pixabay.provider.js';
import { StockController } from './stock.controller.js';
import { STOCK_PREVIEW_DIR, StockPreviewCache } from './stock-preview-cache.js';
import { STOCK_SOURCES, type StockSource } from './stock-source.js';
import { StockService } from './stock.service.js';

/** Stock photos and videos: every service's module exports its source; list it here. */
@Module({
  imports: [MediaModule, PixabayModule],
  controllers: [StockController],
  providers: [
    {
      provide: STOCK_SOURCES,
      useFactory: (pixabay: PixabayProvider): readonly StockSource[] => [pixabay],
      inject: [PixabayProvider],
    },
    { provide: StockPreviewCache, useFactory: () => new StockPreviewCache(STOCK_PREVIEW_DIR) },
    StockService,
  ],
})
export class StockModule {}
