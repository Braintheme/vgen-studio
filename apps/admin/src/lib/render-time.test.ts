import { describe, expect, it } from 'vitest';
import { formatElapsed, renderSeconds } from './render-time';

const startedAt = '2026-12-10T10:00:00.000Z';
const finishedAt = '2026-12-10T10:01:06.400Z';

describe('render time', () => {
  it('measures a finished render from its start to its end', () => {
    expect(renderSeconds({ status: 'done', startedAt, finishedAt })).toBeCloseTo(66.4);
  });

  it('is empty for renders that did not finish', () => {
    expect(renderSeconds({ status: 'failed', startedAt, finishedAt })).toBeNull();
    expect(renderSeconds({ status: 'cancelled', startedAt, finishedAt })).toBeNull();
    expect(renderSeconds({ status: 'rendering', startedAt, finishedAt: null })).toBeNull();
    expect(renderSeconds({ status: 'done', startedAt: null, finishedAt })).toBeNull();
  });

  it('formats whole seconds, minutes and hours', () => {
    expect(formatElapsed(48.2)).toBe('48 s');
    expect(formatElapsed(59.7)).toBe('1 min 0 s');
    expect(formatElapsed(66.4)).toBe('1 min 6 s');
    expect(formatElapsed(3725)).toBe('1 h 2 min');
  });
});
