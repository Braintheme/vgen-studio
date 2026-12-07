import { describe, expect, it } from 'vitest';
import { photoPushAt, sceneTimeline, settledFrame, textFadeAt } from './timeline.js';

describe('sceneTimeline', () => {
  it('overlaps scenes by the crossfade', () => {
    const timeline = sceneTimeline({ fps: 30, durationsSec: [3.5, 2, 4] });
    // 3.5 + 2 + 4 - 2 × 0.35 = 8.8 s.
    expect(timeline.totalFrames).toBe(264);
    expect(timeline.scenes).toEqual([
      { from: 0, to: 105, fadeIn: 0 },
      { from: 95, to: 155, fadeIn: 10 },
      { from: 144, to: 264, fadeIn: 11 },
    ]);
  });

  it('keeps one scene whole', () => {
    expect(sceneTimeline({ fps: 30, durationsSec: [3] })).toEqual({
      scenes: [{ from: 0, to: 90, fadeIn: 0 }],
      totalFrames: 90,
    });
  });

  it('never has zero frames', () => {
    expect(sceneTimeline({ fps: 30, durationsSec: [] }).totalFrames).toBe(1);
  });
});

describe('scene motion', () => {
  it('fades the text in from 0.12 s over 0.3 s', () => {
    expect(textFadeAt(0, 30)).toBe(0);
    expect(textFadeAt(3.6, 30)).toBeCloseTo(0);
    expect(textFadeAt(8.1, 30)).toBeCloseTo(0.5);
    expect(textFadeAt(20, 30)).toBe(1);
  });

  it('pushes a photo in up to 1.12', () => {
    expect(photoPushAt(0, 30)).toBe(1);
    expect(photoPushAt(30, 30)).toBeCloseTo(1.021);
    expect(photoPushAt(600, 30)).toBe(1.12);
  });

  it('shows a scene once it is in', () => {
    const timeline = sceneTimeline({ fps: 30, durationsSec: [3.5, 2] });
    expect(settledFrame(timeline, 0, 30)).toBe(13);
    expect(settledFrame(timeline, 1, 30)).toBe(108);
    expect(settledFrame(timeline, 9, 30)).toBe(108);
  });
});
