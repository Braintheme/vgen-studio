import { describe, expect, it } from 'vitest';
import { reorderItemSettings, sameIds } from './slot-items';

const BLANK = { text: '' };

describe('reorderItemSettings', () => {
  const entries = [{ text: 'a' }, { text: 'b' }, { text: 'c' }];

  it('moves entries with their files', () => {
    expect(reorderItemSettings(['a', 'b', 'c'], ['c', 'a', 'b'], entries, BLANK)).toEqual([
      { text: 'c' },
      { text: 'a' },
      { text: 'b' },
    ]);
  });

  it('drops removed files and adds blanks for new ones', () => {
    expect(reorderItemSettings(['a', 'b', 'c'], ['a', 'c', 'd'], entries, BLANK)).toEqual([
      { text: 'a' },
      { text: 'c' },
      { text: '' },
    ]);
  });

  it("gives a file put in the place of another (a replace) that file's entry", () => {
    expect(reorderItemSettings(['a', 'b', 'c'], ['a', 'x', 'c'], entries, BLANK, 1)).toEqual([
      { text: 'a' },
      { text: 'b' },
      { text: 'c' },
    ]);
  });

  it('gives a blank to a new file in the place of another when it is not a replace', () => {
    expect(reorderItemSettings(['a', 'b'], ['x', 'y'], entries, BLANK)).toEqual([{ text: '' }, { text: '' }]);
  });

  it('fills entries missing from a short array', () => {
    expect(reorderItemSettings(['a', 'b'], ['b', 'a'], [{ text: 'a' }], BLANK)).toEqual([
      { text: '' },
      { text: 'a' },
    ]);
  });

  it('gives entries kept while the list was empty to the first files added', () => {
    expect(reorderItemSettings([], ['x', 'y'], [{ text: 'typed first' }], BLANK)).toEqual([
      { text: 'typed first' },
      { text: '' },
    ]);
  });

  it('copies, never shares, the blank', () => {
    const [first, second] = reorderItemSettings([], ['x', 'y'], [], BLANK);
    expect(first).not.toBe(second);
    expect(first).not.toBe(BLANK);
  });
});

describe('sameIds', () => {
  it('compares order too', () => {
    expect(sameIds(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameIds(['a', 'b'], ['b', 'a'])).toBe(false);
  });
});
