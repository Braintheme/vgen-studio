import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * App-wide settings edited in the admin (e.g. an integration's API key), one row per group.
 * The value's shape belongs to the API module that owns the key; read through its cache.
 */
@Entity('app_setting')
export class AppSettingEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  key: string;

  @Column({ type: 'jsonb' })
  value: Record<string, unknown>;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
