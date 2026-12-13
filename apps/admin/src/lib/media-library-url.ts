// Pure: the Media page's filters and page in the URL query
// (`/media?kind=groups&group=…&from=2026-11-16&to=2026-11-20&page=3`).
import { MediaLibraryQuerySchema, type MediaLibraryQuery } from '@vgen/shared';
import { parseDayRange, type DayRange } from './day-range';

/** The library's view: files by type ("all" = photos and videos), or its groups. */
export type MediaLibraryView = 'all' | 'image' | 'video' | 'groups';

export interface MediaLibraryUrlState {
  readonly kind: MediaLibraryView;
  readonly sort: MediaLibraryQuery['sort'];
  /** The open group (Groups view only). */
  readonly groupId: string | null;
  /** The date taken filter; `null`: any date. */
  readonly taken: DayRange | null;
  readonly page: number;
}

export const MEDIA_LIBRARY_QUERY_PARAMS = {
  kind: 'kind',
  sort: 'sort',
  group: 'group',
  from: 'from',
  to: 'to',
  page: 'page',
} as const;

const VIEWS: readonly MediaLibraryView[] = ['all', 'image', 'video', 'groups'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const first = (value: unknown): string | null => {
  const single: unknown = Array.isArray(value) ? value[0] : value;
  return typeof single === 'string' ? single : null;
};

/** Reads the state from a URL query; anything unknown falls back to the defaults. */
export const parseMediaLibraryQuery = (query: Readonly<Record<string, unknown>>): MediaLibraryUrlState => {
  const P = MEDIA_LIBRARY_QUERY_PARAMS;
  const kindValue = first(query[P.kind]);
  const kind = VIEWS.find((view) => view === kindValue) ?? 'all';
  const sort = MediaLibraryQuerySchema.shape.sort.safeParse(first(query[P.sort]) ?? undefined);
  const group = first(query[P.group]);
  const page = Number(first(query[P.page]));
  return {
    kind,
    sort: sort.success ? sort.data : 'newest',
    // A group is open in the Groups view only.
    groupId: kind === 'groups' && group !== null && UUID.test(group) ? group : null,
    taken: parseDayRange(first(query[P.from]), first(query[P.to])),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
};

/** The URL query of a state: defaults are left out, so a plain `/media` is the default view. */
export const toMediaLibraryQuery = (state: MediaLibraryUrlState): Record<string, string> => {
  const P = MEDIA_LIBRARY_QUERY_PARAMS;
  return {
    ...(state.kind === 'all' ? {} : { [P.kind]: state.kind }),
    ...(state.sort === 'newest' ? {} : { [P.sort]: state.sort }),
    ...(state.kind === 'groups' && state.groupId ? { [P.group]: state.groupId } : {}),
    ...(state.taken ? { [P.from]: state.taken.from, [P.to]: state.taken.to } : {}),
    ...(state.page > 1 ? { [P.page]: String(state.page) } : {}),
  };
};

/** Whether two queries name the same state (parameter order aside). */
export const sameMediaLibraryQuery = (
  a: Readonly<Record<string, string>>,
  b: Readonly<Record<string, string>>,
): boolean => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
};
