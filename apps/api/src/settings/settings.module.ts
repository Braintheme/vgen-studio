import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppSettingEntity } from '@vgen/db';
import { SettingsStore } from './settings.store.js';

/** App settings storage; each integration module owns its group and its `/settings/<group>` API. */
@Module({
  imports: [TypeOrmModule.forFeature([AppSettingEntity])],
  providers: [SettingsStore],
  exports: [SettingsStore],
})
export class SettingsModule {}
