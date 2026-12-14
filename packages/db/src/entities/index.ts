import { AppSettingEntity } from './app-setting.entity.js';
import { MediaAssetEntity } from './media-asset.entity.js';
import { MediaGroupEntity, MediaGroupItemEntity } from './media-group.entity.js';
import { MusicTrackEntity } from './music-track.entity.js';
import { ProductEntity } from './product.entity.js';
import { ProjectEntity } from './project.entity.js';
import { RenderJobEntity } from './render-job.entity.js';
import { StylePresetEntity } from './style-preset.entity.js';

export * from './app-setting.entity.js';
export * from './media-asset.entity.js';
export * from './media-group.entity.js';
export * from './music-track.entity.js';
export * from './product.entity.js';
export * from './project.entity.js';
export * from './render-job.entity.js';
export * from './style-preset.entity.js';

export const ENTITIES = [
  MediaAssetEntity,
  MediaGroupEntity,
  MediaGroupItemEntity,
  MusicTrackEntity,
  StylePresetEntity,
  ProductEntity,
  ProjectEntity,
  RenderJobEntity,
  AppSettingEntity,
];
