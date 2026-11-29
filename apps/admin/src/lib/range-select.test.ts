import { describe, expect, it } from 'vitest';
import { rangeSelect } from './range-select';

const ORDER = ['a', 'b', 'c', 'd', 'e'];

describe('rangeSelect', () => {
  it('adds everything between the anchor and the clicked file', () => {
    expect(rangeSelect({ order: ORDER, selected: ['a'], anchor: 'a', target: 'd', room: 10 })).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });

  it('works backwards and keeps what was selected before', () => {
    expect(rangeSelect({ order: ORDER, selected: ['e', 'd'], anchor: 'd', target: 'b', room: 10 })).toEqual([
      'e',
      'd',
      'c',
      'b',
    ]);
  });

  it('stops at the slot limit and skips files of another kind', () => {
    expect(rangeSelect({ order: ORDER, selected: ['a'], anchor: 'a', target: 'e', room: 3 })).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(
      rangeSelect({
        order: ORDER,
        selected: [],
        anchor: 'a',
        target: 'c',
        room: 10,
        disabled: new Set(['b']),
      }),
    ).toEqual(['a', 'c']);
  });

  it('is no range without an anchor on screen', () => {
    expect(rangeSelect({ order: ORDER, selected: [], anchor: null, target: 'c', room: 10 })).toBeNull();
    expect(rangeSelect({ order: ORDER, selected: [], anchor: 'z', target: 'c', room: 10 })).toBeNull();
  });
});
