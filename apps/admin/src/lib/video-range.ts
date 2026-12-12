// Pure rules of a video fragment selection (no Vue): limits, rounding, which handle moved.

export interface VideoRangeValue {
  readonly startSec: number;
  readonly endSec: number;
}

export interface VideoRangeLimits {
  /** Length of the whole video. */
  readonly durationSec: number;
  /** Shortest and longest allowed fragment. */
  readonly minSec: number;
  readonly maxSec: number;
}

/** A slot's fragment rules (the media dialog's trimmer): shortest, longest, preferred length. */
export interface SlotTrim {
  readonly minSec: number;
  readonly maxSec: number;
  readonly preferredSec: number;
}

/** Fragment times are stored with 0.1 s precision. */
const round = (seconds: number): number => Math.round(seconds * 10) / 10;

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/**
 * Brings a fragment within the video and the length limits. When only one handle moved
 * (compared with `previous`), that handle wins and the other one follows; otherwise the
 * start is kept. A video shorter than `minSec` is used whole.
 */
export const clampVideoRange = (
  next: VideoRangeValue,
  limits: VideoRangeLimits,
  previous?: VideoRangeValue,
): VideoRangeValue => {
  const duration = round(Math.max(0, limits.durationSec));
  const minSec = Math.min(limits.minSec, duration);
  const maxSec = Math.min(limits.maxSec, duration);
  const endMoved =
    previous !== undefined && previous.startSec === next.startSec && previous.endSec !== next.endSec;
  if (endMoved) {
    const endSec = clamp(round(next.endSec), minSec, duration);
    const startSec = clamp(round(next.startSec), Math.max(0, endSec - maxSec), endSec - minSec);
    return { startSec: round(startSec), endSec };
  }
  const startSec = clamp(round(next.startSec), 0, duration - minSec);
  const endSec = clamp(round(next.endSec), startSec + minSec, Math.min(duration, startSec + maxSec));
  return { startSec: round(startSec), endSec: round(endSec) };
};

/** The fragment a freshly chosen video starts with: from 0, the preferred length if it fits. */
export const initialVideoRange = (limits: VideoRangeLimits, preferredSec: number): VideoRangeValue =>
  clampVideoRange({ startSec: 0, endSec: preferredSec }, limits);

export const isSameRange = (a: VideoRangeValue, b: VideoRangeValue): boolean =>
  a.startSec === b.startSec && a.endSec === b.endSec;

/**
 * A range moved as a whole by `deltaSec` (dragging the selected part of a timeline): its length
 * stays, it stops at the ends of the video, its start snaps to `step`.
 */
export const shiftRange = (
  range: readonly [number, number],
  deltaSec: number,
  durationSec: number,
  step = 0.1,
): [number, number] => {
  const length = Math.max(0, range[1] - range[0]);
  // The latest start on the step grid (a video's length rarely is a whole number of steps).
  const free = Math.max(0, Math.floor((durationSec - length) / step + 1e-9) * step);
  const snapped = Math.round((range[0] + deltaSec) / step) * step;
  const start = Math.min(free, Math.max(0, snapped));
  const round = (value: number): number => Number(value.toFixed(6));
  return [round(start), round(start + length)];
};

/**
 * The fragment a video in a slot starts with: one picked in the media dialog (`pending`) wins;
 * a newly picked video in a single slot starts from the top; otherwise the stored range is kept
 * (within the limits).
 */
export const startRange = (input: {
  readonly limits: VideoRangeLimits;
  readonly preferredSec: number;
  readonly current: VideoRangeValue | null;
  readonly replaced: boolean;
  readonly pending: VideoRangeValue | null;
}): VideoRangeValue => {
  const initial = initialVideoRange(input.limits, input.preferredSec);
  if (input.pending) return clampVideoRange(input.pending, input.limits);
  if (input.replaced) return initial;
  return clampVideoRange(input.current ?? initial, input.limits);
};

/** Two fragments within `toleranceSec` of each other (a part clamped to the proxy's length). */
export const isNearRange = (a: VideoRangeValue, b: VideoRangeValue, toleranceSec = 0.15): boolean =>
  Math.abs(a.startSec - b.startSec) <= toleranceSec && Math.abs(a.endSec - b.endSec) <= toleranceSec;
