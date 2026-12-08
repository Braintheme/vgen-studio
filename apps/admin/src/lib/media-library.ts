// Pure helpers of the media library (no Vue): DTOs -> tiles, the selection's totals.
import type { MediaLibraryItemDto } from '@vgen/shared';
import { formatBytes, formatDuration, formatRelativeTime } from './format';
import type { MediaTileView } from './ui-types';

/** Library items as tiles, with their draft usage and selection. */
export const toMediaTiles = (
  items: readonly MediaLibraryItemDto[],
  draftUsage: ReadonlyMap<string, readonly string[]>,
  selected: ReadonlySet<string>,
  now: Date = new Date(),
): MediaTileView[] =>
  items.map((item) => ({
    id: item.id,
    kind: item.kind,
    name: item.originalName,
    thumbUrl: item.thumbUrl ?? item.previewUrl,
    sizeLabel: formatBytes(item.size),
    dateLabel: formatRelativeTime(item.createdAt, now),
    durationLabel:
      item.kind === 'video' && item.durationSec !== null ? formatDuration(item.durationSec) : null,
    renderCount: item.renderCount,
    projectCount: item.projectCount,
    groupCount: item.groupCount,
    draftTemplates: draftUsage.get(item.id) ?? [],
    selected: selected.has(item.id),
  }));

/** What deleting the selected files means: how many, how big, and what still uses them. */
export interface SelectionSummary {
  readonly count: number;
  readonly bytes: number;
  /** Files some render uses (re-rendering those renders will fail). */
  readonly inRenders: number;
  /** Files a project uses (its slot becomes empty). */
  readonly inProjects: number;
  /** Files a template's draft holds (the slot becomes empty). */
  readonly inDrafts: number;
}

export const summarizeSelection = (
  items: Iterable<Pick<MediaLibraryItemDto, 'id' | 'size' | 'renderCount' | 'projectCount'>>,
  draftUsage: ReadonlyMap<string, readonly string[]>,
): SelectionSummary => {
  let count = 0;
  let bytes = 0;
  let inRenders = 0;
  let inProjects = 0;
  let inDrafts = 0;
  for (const item of items) {
    count += 1;
    bytes += item.size;
    if (item.renderCount > 0) inRenders += 1;
    if (item.projectCount > 0) inProjects += 1;
    if ((draftUsage.get(item.id)?.length ?? 0) > 0) inDrafts += 1;
  }
  return { count, bytes, inRenders, inProjects, inDrafts };
};

/** The page after `page` while files remain (an infinite list's next page). */
export const nextPageParam = (page: {
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
}): number | undefined => (page.page * page.pageSize < page.total ? page.page + 1 : undefined);

/** Items without repeats (pages shift when files are added meanwhile): the first one stays. */
export const uniqueById = <T extends { readonly id: string }>(items: readonly T[]): T[] => {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
};

/** Items in the order of `ids` (a group's order); items not in `ids` keep their order after them. */
export const orderByIds = <T extends { readonly id: string }>(
  items: readonly T[],
  ids: readonly string[],
): T[] => {
  const rank = new Map(ids.map((id, index) => [id, index]));
  const last = ids.length;
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (rank.get(a.item.id) ?? last) - (rank.get(b.item.id) ?? last) || a.index - b.index)
    .map(({ item }) => item);
};
