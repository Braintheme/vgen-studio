import { describe, expect, it } from 'vitest';
import { parseMediaLibraryQuery, sameMediaLibraryQuery, toMediaLibraryQuery } from './media-library-url';

const GROUP = '0b9c7f4e-2d1a-4c3b-9e8f-1a2b3c4d5e6f';

describe('media library URL query', () => {
  it('reads the defaults from an empty query and writes none back', () => {
    const state = parseMediaLibraryQuery({});
    expect(state).toEqual({ kind: 'all', sort: 'newest', groupId: null, taken: null, page: 1 });
    expect(toMediaLibraryQuery(state)).toEqual({});
  });

  it('round-trips a view, sort, open group and page', () => {
    const query = {
      kind: 'groups',
      sort: 'taken',
      group: GROUP,
      from: '2026-11-16',
      to: '2026-11-20',
      page: '3',
    };
    expect(toMediaLibraryQuery(parseMediaLibraryQuery(query))).toEqual(query);
  });

  it('ignores unknown values and a group outside the Groups view', () => {
    expect(parseMediaLibraryQuery({ kind: 'audio', sort: 'random', page: '-2' })).toEqual({
      kind: 'all',
      sort: 'newest',
      groupId: null,
      taken: null,
      page: 1,
    });
    expect(parseMediaLibraryQuery({ kind: 'image', group: GROUP }).groupId).toBeNull();
    expect(parseMediaLibraryQuery({ kind: 'groups', group: 'not-a-uuid' }).groupId).toBeNull();
  });

  it('drops a date range with a missing or broken end', () => {
    expect(parseMediaLibraryQuery({ from: '2026-11-16' }).taken).toBeNull();
    expect(parseMediaLibraryQuery({ from: '2026-11-16', to: '2026-02-30' }).taken).toBeNull();
  });

  it('takes the first of repeated parameters', () => {
    expect(parseMediaLibraryQuery({ kind: ['video', 'image'] }).kind).toBe('video');
  });

  it('compares queries regardless of parameter order', () => {
    expect(sameMediaLibraryQuery({ kind: 'video', page: '2' }, { page: '2', kind: 'video' })).toBe(true);
    expect(sameMediaLibraryQuery({ kind: 'video' }, { kind: 'video', page: '2' })).toBe(false);
  });
});
