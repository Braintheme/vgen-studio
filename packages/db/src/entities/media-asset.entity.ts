import type { MediaKind, MediaRole } from '@vgen/shared';
import { Check, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../transformers.js';

@Entity('media_asset')
@Check(`"kind" IN ('image', 'audio', 'video')`)
@Check(`"role" IN ('upload', 'render_output', 'thumbnail', 'derivative')`)
export class MediaAssetEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 16 })
  kind: MediaKind;

  @Index()
  @Column({ type: 'varchar', length: 32, default: 'upload' })
  role: MediaRole;

  @Column({ type: 'varchar', length: 512 })
  originalName: string;

  @Column({ type: 'varchar', length: 128 })
  mime: string;

  @Column({ type: 'bigint', transformer: numericTransformer })
  size: number;

  /** Storage-relative key; never an absolute path, so storage backends are swappable. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 1024 })
  storageKey: string;

  @Column({ type: 'integer', nullable: true })
  width: number | null;

  @Column({ type: 'integer', nullable: true })
  height: number | null;

  @Column({ type: 'double precision', nullable: true })
  durationSec: number | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  checksum: string | null;

  /** Kind-specific extras: color profile, derivative keys, waveform peaks key, etc. */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  meta: Record<string, unknown>;

  /** When the photo / video was taken (EXIF, container tags); `null` when the file does not say. */
  @Column({ type: 'timestamptz', nullable: true })
  capturedAt: Date | null;

  /** The local calendar day of `capturedAt` (`2026-11-16`): the library's "date taken" filter. */
  @Index('ix_media_asset_captured_on')
  @Column({ type: 'date', nullable: true })
  capturedOn: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
