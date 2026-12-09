import { describe, expect, it } from 'vitest';
import { clipBox, fieldMatches } from './edit-targets';

describe('edit targets', () => {
  it('match a field and its parts, not its namesakes', () => {
    expect(fieldMatches('params.screenBorder', 'params.screenBorder')).toBe(true);
    expect(fieldMatches('params.screenBorder.width', 'params.screenBorder')).toBe(true);
    expect(fieldMatches('params.screenBorderX', 'params.screenBorder')).toBe(false);
  });

  it('clip a part reaching past the frame', () => {
    expect(clipBox({ left: -10, top: 20, width: 120, height: 500 }, 100, 300)).toEqual({
      left: 0,
      top: 20,
      width: 100,
      height: 280,
    });
  });
});
