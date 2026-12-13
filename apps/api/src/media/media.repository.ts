import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MediaAssetEntity } from '@vgen/db';
import {
  LIBRARY_MEDIA_KINDS,
  type MediaKind,
  type MediaLibraryQuery,
  type MediaDays,
  type MediaDaysQuery,
} from '@vgen/shared';
import { In, Repository } from 'typeorm';

/**
 * Media ids a render's props snapshot uses (`props.media`: one id or a list per slot), as a
 * set-returning SQL fragment over `render_job` aliased `r`.
 */
const RENDER_MEDIA_IDS = `
  SELECT ref
  FROM jsonb_each(CASE WHEN jsonb_typeof(r.props->'media') = 'object' THEN r.props->'media' ELSE '{}'::jsonb END) slot,
  LATERAL jsonb_array_elements_text(
    CASE jsonb_typeof(slot.value)
      WHEN 'array' THEN slot.value
      WHEN 'string' THEN jsonb_build_array(slot.value)
      ELSE '[]'::jsonb
    END
  ) ref`;

/** Media ids a project references (its `media` slots), as a set-returning SQL fragment over `project` aliased `p`. */
const PROJECT_MEDIA_IDS = `
  SELECT ref
  FROM jsonb_each(CASE WHEN jsonb_typeof(p.media) = 'object' THEN p.media ELSE '{}'::jsonb END) slot,
  LATERAL jsonb_array_elements_text(
    CASE jsonb_typeof(slot.value)
      WHEN 'array' THEN slot.value
      WHEN 'string' THEN jsonb_build_array(slot.value)
      ELSE '[]'::jsonb
    END
  ) ref`;

const ORDER = {
  newest: { column: 'asset.createdAt', direction: 'DESC' },
  oldest: { column: 'asset.createdAt', direction: 'ASC' },
  largest: { column: 'asset.size', direction: 'DESC' },
  // By the local day first (files without a zone keep their local time as UTC: within a day
  // the order can be off by the zone). Files without a date taken go after the dated ones.
  taken: { column: 'asset.capturedOn', direction: 'DESC' },
} as const;

/** Data access for media assets; only MediaService uses it (other modules go through the service). */
@Injectable()
export class MediaRepository {
  constructor(
    @InjectRepository(MediaAssetEntity) private readonly repository: Repository<MediaAssetEntity>,
  ) {}

  findById(id: string): Promise<MediaAssetEntity | null> {
    return this.repository.findOneBy({ id });
  }

  findByIds(ids: readonly string[]): Promise<MediaAssetEntity[]> {
    return ids.length === 0 ? Promise.resolve([]) : this.repository.findBy({ id: In([...ids]) });
  }

  /** Uploaded photos / videos for the library page, plus the size of all of them. */
  async listLibrary(
    query: MediaLibraryQuery,
  ): Promise<{ items: MediaAssetEntity[]; total: number; totalBytes: number }> {
    const base = this.repository
      .createQueryBuilder('asset')
      .where('asset.role = :role', { role: 'upload' })
      .andWhere('asset.kind IN (:...kinds)', { kinds: query.kind ? [query.kind] : [...LIBRARY_MEDIA_KINDS] });
    if (query.search) {
      // A literal match: `%` and `_` in the search are not wildcards.
      const escaped = query.search.replace(/[\\%_]/g, (char) => `\\${char}`);
      base.andWhere('asset.originalName ILIKE :search', { search: `%${escaped}%` });
    }
    // A date range leaves out the files without a date taken.
    if (query.takenFrom) base.andWhere('asset.capturedOn >= :takenFrom', { takenFrom: query.takenFrom });
    if (query.takenTo) base.andWhere('asset.capturedOn <= :takenTo', { takenTo: query.takenTo });
    if (query.orientation) {
      // Width / height are the display size (EXIF orientation and video rotation applied).
      const shape = { horizontal: '>', vertical: '<', square: '=' }[query.orientation];
      base.andWhere(`asset.width ${shape} asset.height`);
    }
    if (query.groupId) {
      base.andWhere(
        'EXISTS (SELECT 1 FROM media_group_item gi WHERE gi.asset_id = asset.id AND gi.group_id = :groupId)',
        { groupId: query.groupId },
      );
    }
    const order = ORDER[query.sort];
    const [items, total] = await base
      .clone()
      .orderBy(order.column, order.direction, 'NULLS LAST')
      .addOrderBy(query.sort === 'taken' ? 'asset.capturedAt' : 'asset.createdAt', 'DESC')
      .addOrderBy('asset.id', 'ASC')
      .skip((query.page - 1) * query.pageSize)
      .take(query.pageSize)
      .getManyAndCount();
    const sum = await base
      .clone()
      .select('COALESCE(SUM(asset.size), 0)', 'bytes')
      .getRawOne<{ bytes: string }>();
    return { items, total, totalBytes: Number(sum?.bytes ?? 0) };
  }

  /** The days photos / videos were taken on (oldest first) and how many files each has. */
  async libraryDays(query: MediaDaysQuery): Promise<MediaDays> {
    const builder = this.repository
      .createQueryBuilder('asset')
      .select(`to_char(asset.capturedOn, 'YYYY-MM-DD')`, 'day')
      .addSelect('COUNT(*)::int', 'count')
      .where('asset.role = :role', { role: 'upload' })
      .andWhere('asset.kind IN (:...kinds)', { kinds: query.kind ? [query.kind] : [...LIBRARY_MEDIA_KINDS] })
      .andWhere('asset.capturedOn IS NOT NULL');
    if (query.groupId) {
      builder.andWhere(
        'EXISTS (SELECT 1 FROM media_group_item gi WHERE gi.asset_id = asset.id AND gi.group_id = :groupId)',
        { groupId: query.groupId },
      );
    }
    const rows = await builder
      .groupBy('day')
      .orderBy('day', 'ASC')
      .getRawMany<{ day: string; count: number }>();
    return rows.map((row) => ({ day: row.day, count: row.count }));
  }

  /** Library files whose date taken was never read (uploaded before it was): `make media-capture-dates`. */
  findWithoutCapture(): Promise<MediaAssetEntity[]> {
    return this.repository
      .createQueryBuilder('asset')
      .where('asset.role = :role', { role: 'upload' })
      .andWhere('asset.kind IN (:...kinds)', { kinds: [...LIBRARY_MEDIA_KINDS] })
      .andWhere('asset.capturedAt IS NULL')
      .andWhere(`NOT asset.meta ? 'captureChecked'`)
      .orderBy('asset.createdAt', 'DESC')
      .getMany();
  }

  /** Records the date taken (or that the file has none: it is not read again). */
  async setCapture(id: string, capture: { readonly at: Date; readonly day: string } | null): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .update()
      .set({
        capturedAt: capture?.at ?? null,
        capturedOn: capture?.day ?? null,
        meta: () => `meta || '{"captureChecked": true}'::jsonb`,
      })
      .where('id = :id', { id })
      .execute();
  }

  /** How many renders use each of the given media ids (ids no render uses are absent). */
  async renderCounts(ids: readonly string[]): Promise<ReadonlyMap<string, number>> {
    if (ids.length === 0) return new Map();
    const rows: { id: string; count: number }[] = await this.repository.manager.query(
      `SELECT used.ref AS id, COUNT(DISTINCT r.id)::int AS count
       FROM render_job r, LATERAL (${RENDER_MEDIA_IDS}) used
       WHERE used.ref = ANY($1::text[])
       GROUP BY used.ref`,
      [[...ids]],
    );
    return new Map(rows.map((row) => [row.id, row.count]));
  }

  /** How many projects use each of the given media ids (ids no project uses are absent). */
  async projectCounts(ids: readonly string[]): Promise<ReadonlyMap<string, number>> {
    if (ids.length === 0) return new Map();
    const rows: { id: string; count: number }[] = await this.repository.manager.query(
      `SELECT used.ref AS id, COUNT(DISTINCT p.id)::int AS count
       FROM project p, LATERAL (${PROJECT_MEDIA_IDS}) used
       WHERE used.ref = ANY($1::text[])
       GROUP BY used.ref`,
      [[...ids]],
    );
    return new Map(rows.map((row) => [row.id, row.count]));
  }

  /** How many media groups hold each of the given media ids (ids in no group are absent). */
  async groupCounts(ids: readonly string[]): Promise<ReadonlyMap<string, number>> {
    if (ids.length === 0) return new Map();
    const rows: { id: string; count: number }[] = await this.repository.manager.query(
      `SELECT asset_id AS id, COUNT(*)::int AS count FROM media_group_item WHERE asset_id = ANY($1::uuid[]) GROUP BY asset_id`,
      [[...ids]],
    );
    return new Map(rows.map((row) => [row.id, row.count]));
  }

  /**
   * Uploaded photos / videos older than `before`, used by no render, project, preset (settings
   * images) or group and not in `keepIds`.
   */
  findUnused(before: Date, keepIds: readonly string[]): Promise<MediaAssetEntity[]> {
    return (
      this.repository
        .createQueryBuilder('asset')
        .where('asset.role = :role', { role: 'upload' })
        .andWhere('asset.kind IN (:...kinds)', { kinds: [...LIBRARY_MEDIA_KINDS] })
        .andWhere('asset.createdAt < :before', { before })
        .andWhere(keepIds.length > 0 ? 'asset.id NOT IN (:...keep)' : 'TRUE', { keep: [...keepIds] })
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM render_job r, LATERAL (${RENDER_MEDIA_IDS}) used WHERE used.ref = asset.id::text)`,
        )
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM project p, LATERAL (${PROJECT_MEDIA_IDS}) used WHERE used.ref = asset.id::text)`,
        )
        .andWhere('NOT EXISTS (SELECT 1 FROM media_group_item gi WHERE gi.asset_id = asset.id)')
        // Images chosen in settings (a title's PNG, `imageAssetField`) of presets, projects, renders.
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM style_preset sp WHERE strpos(sp.props::text, asset.id::text) > 0)`,
        )
        .andWhere(`NOT EXISTS (SELECT 1 FROM project p WHERE strpos(p.settings::text, asset.id::text) > 0)`)
        .andWhere(
          `NOT EXISTS (SELECT 1 FROM render_job r WHERE strpos((r.props->'params')::text, asset.id::text) > 0)`,
        )
        .getMany()
    );
  }

  /** Uploaded photos / videos that have a preview but no thumbnail yet (uploaded before thumbnails). */
  findWithoutThumbnail(): Promise<MediaAssetEntity[]> {
    return this.repository
      .createQueryBuilder('asset')
      .where('asset.role = :role', { role: 'upload' })
      .andWhere('asset.kind IN (:...kinds)', { kinds: [...LIBRARY_MEDIA_KINDS] })
      .andWhere(`asset.meta ? 'previewKey'`)
      .andWhere(`NOT asset.meta ? 'thumbKey'`)
      .orderBy('asset.createdAt', 'DESC')
      .getMany();
  }

  /** Records a thumbnail in `meta` (merged in SQL: the other keys stay as they are). */
  async setThumbKey(id: string, thumbKey: string): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .update()
      .set({ meta: () => `meta || jsonb_build_object('thumbKey', :thumbKey::text)` })
      .where('id = :id', { id })
      .setParameters({ thumbKey })
      .execute();
  }

  /** Merges keys into `meta` in SQL (the other keys stay as they are). */
  async mergeMeta(id: string, patch: Readonly<Record<string, unknown>>): Promise<void> {
    await this.repository
      .createQueryBuilder()
      .update()
      .set({ meta: () => `meta || :patch::jsonb` })
      .where('id = :id', { id })
      .setParameters({ patch: JSON.stringify(patch) })
      .execute();
  }

  /**
   * Uploads of `kind` imported whole from a stock service (`meta.source`), by their id there (a
   * service may number photos and videos separately). Parts of videos are left out.
   */
  findBySource(provider: string, kind: MediaKind, sourceIds: readonly string[]): Promise<MediaAssetEntity[]> {
    if (sourceIds.length === 0) return Promise.resolve([]);
    return this.repository
      .createQueryBuilder('asset')
      .where(`asset.role = 'upload'`)
      .andWhere('asset.kind = :kind', { kind })
      .andWhere(`asset.meta -> 'source' ->> 'provider' = :provider`, { provider })
      .andWhere(`asset.meta -> 'source' ->> 'id' IN (:...sourceIds)`, { sourceIds: [...sourceIds] })
      .andWhere(`asset.meta -> 'source' -> 'fragment' IS NULL`)
      .getMany();
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }

  save(asset: Partial<MediaAssetEntity>): Promise<MediaAssetEntity> {
    return this.repository.save(this.repository.create(asset));
  }
}
