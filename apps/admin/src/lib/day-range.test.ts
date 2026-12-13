import { describe, expect, it } from 'vitest';
import { addMonths, inRange, isDayKey, monthGrid, parseDayRange, pickDay, rangeLabel } from './day-range';

describe('day-range', () => {
  it('tells real days from other strings', () => {
    expect(isDayKey('2026-11-16')).toBe(true);
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('2026-11')).toBe(false);
    expect(isDayKey(20261116)).toBe(false);
  });

  it('moves between months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });

  it('lays a month out in Monday-first weeks', () => {
    // 1 December 2026 is a Tuesday; 31 December a Thursday.
    const weeks = monthGrid('2026-12');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.[0]).toEqual({ day: '2026-11-30', label: '30', outside: true });
    expect(weeks[0]?.[1]).toEqual({ day: '2026-12-01', label: '1', outside: false });
    expect(weeks.at(-1)?.at(-1)).toEqual({ day: '2027-01-03', label: '3', outside: true });
  });

  it('picks one day, then closes the range on either side', () => {
    const first = pickDay(null, false, '2026-11-20');
    expect(first).toEqual({ range: { from: '2026-11-20', to: '2026-11-20' }, open: true });
    expect(pickDay(first.range, true, '2026-11-16')).toEqual({
      range: { from: '2026-11-16', to: '2026-11-20' },
      open: false,
    });
    expect(pickDay(first.range, true, '2026-11-25').range).toEqual({ from: '2026-11-20', to: '2026-11-25' });
    // A closed range: the next click starts again.
    expect(pickDay({ from: '2026-11-16', to: '2026-11-20' }, false, '2026-12-01').open).toBe(true);
    expect(inRange({ from: '2026-11-16', to: '2026-11-20' }, '2026-11-18')).toBe(true);
    expect(inRange(null, '2026-11-18')).toBe(false);
  });

  it('labels ranges briefly', () => {
    expect(rangeLabel({ from: '2026-11-16', to: '2026-11-16' })).toBe('16 Nov 2026');
    expect(rangeLabel({ from: '2026-11-16', to: '2026-11-20' })).toBe('16 – 20 Nov 2026');
    expect(rangeLabel({ from: '2026-11-30', to: '2026-12-02' })).toBe('30 Nov – 2 Dec 2026');
    expect(rangeLabel({ from: '2025-12-30', to: '2026-01-02' })).toBe('30 Dec 2025 – 2 Jan 2026');
  });

  it('reads a range from the URL', () => {
    expect(parseDayRange('2026-11-20', '2026-11-16')).toEqual({ from: '2026-11-16', to: '2026-11-20' });
    expect(parseDayRange('2026-11-20', undefined)).toBeNull();
    expect(parseDayRange('bad', '2026-11-16')).toBeNull();
  });
});
