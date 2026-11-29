// Pure placement of each photo's spot on the next one (no React / Remotion imports).
import { mix } from '../../core/motion.js';
import { seeded } from '../../core/random.js';
import { regionDetail, type DetailGrid, type FrameRect } from '../../core/regions/detail.js';
import { spotCenter, type Spot } from './geometry.js';

/** How spots are chosen: the calmest area of each photo, the reference's sequence, or random. */
export const PLACEMENTS = ['auto', 'pattern', 'random'] as const;
export type Placement = (typeof PLACEMENTS)[number];

/** Spot centres of references/6 (frame fractions), repeated along longer chains. */
export const REFERENCE_PATTERN: readonly { readonly x: number; readonly y: number }[] = [
  { x: 0.19, y: 0.2 },
  { x: 0.83, y: 0.82 },
  { x: 0.61, y: 0.34 },
  { x: 0.15, y: 0.46 },
  { x: 0.58, y: 0.35 },
  { x: 0.16, y: 0.25 },
];

/** Candidate spot centres per row / column of the allowed area. */
const GRID_COLS = 5;
const GRID_ROWS = 7;
/** Weights of the auto score (detail is 0..~0.3 on real photos). */
const CENTRE_PENALTY = 0.06;
const REPEAT_PENALTY = 0.08;
/** Spots closer than this (frame fractions) to the previous one count as a repeat. */
const REPEAT_DISTANCE = 0.3;

export interface SpotOptions {
  /** Photos in the chain (spots exist for photos 1..count - 1). */
  readonly count: number;
  readonly placement: Placement;
  /** Share of the frame. */
  readonly size: number;
  /** Shrink spots along the chain (≈ 1.3 → 0.72 of `size`), like the reference. */
  readonly shrinkAlongChain: boolean;
  readonly seed: number;
  /** Where spots may go (frame fractions): the safe area minus a margin. */
  readonly area: FrameRect;
  /** Detail maps per photo, for `auto` (a missing one falls back to the pattern). */
  readonly grids: readonly (DetailGrid | null)[];
}

export const spotSize = (
  options: Pick<SpotOptions, 'count' | 'size' | 'shrinkAlongChain'>,
  to: number,
): number => {
  if (!options.shrinkAlongChain) return options.size;
  const share = options.count <= 2 ? 0 : (to - 1) / (options.count - 2);
  return options.size * mix(1.3, 0.72, share);
};

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** A spot of `size` centred on (cx, cy), kept inside the area. */
const spotAt = (cx: number, cy: number, size: number, area: FrameRect): Spot => ({
  x: clamp(cx - size / 2, area.x, Math.max(area.x, area.x + area.width - size)),
  y: clamp(cy - size / 2, area.y, Math.max(area.y, area.y + area.height - size)),
  size,
});

/** Candidate spots of `size`, evenly spread over the area. */
const candidates = (size: number, area: FrameRect): Spot[] => {
  const spots: Spot[] = [];
  const spanX = Math.max(0, area.width - size);
  const spanY = Math.max(0, area.height - size);
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      spots.push({
        x: area.x + (spanX * col) / (GRID_COLS - 1),
        y: area.y + (spanY * row) / (GRID_ROWS - 1),
        size,
      });
    }
  }
  return spots;
};

const distance = (a: Spot, b: Spot): number => {
  const ca = spotCenter(a);
  const cb = spotCenter(b);
  return Math.hypot(ca.x - cb.x, ca.y - cb.y);
};

/** The detail under a spot and a little around it (the photo shrinking in covers that too). */
const detailUnder = (grid: DetailGrid, spot: Spot): number => {
  const pad = spot.size * 0.15;
  return regionDetail(grid, {
    x: spot.x - pad,
    y: spot.y - pad,
    width: spot.size + 2 * pad,
    height: spot.size + 2 * pad,
  });
};

const patternSpot = (to: number, size: number, area: FrameRect): Spot => {
  const centre = REFERENCE_PATTERN[(to - 1) % REFERENCE_PATTERN.length] ?? { x: 0.5, y: 0.5 };
  return spotAt(centre.x, centre.y, size, area);
};

/**
 * Spots for every link: index `to` holds the spot on photo `to` where photo `to - 1` lands
 * (index 0 is unused and repeats index 1). Deterministic for the same input.
 */
export const nestSpots = (options: SpotOptions): readonly Spot[] => {
  const spots: Spot[] = [];
  let previous: Spot | null = null;
  for (let to = 1; to < Math.max(2, options.count); to += 1) {
    const size = spotSize(options, to);
    const grid = options.grids[to] ?? null;
    let spot: Spot;
    if (options.placement === 'random') {
      const all = candidates(size, options.area);
      const away = all.filter((candidate) => !previous || distance(candidate, previous) >= REPEAT_DISTANCE);
      const pool = away.length > 0 ? away : all;
      const pick = pool[Math.floor(seeded(options.seed, `spot-${to}`) * pool.length)] ?? all[0];
      const jitterX = (seeded(options.seed, `spot-${to}-x`) - 0.5) * (options.area.width / GRID_COLS);
      const jitterY = (seeded(options.seed, `spot-${to}-y`) - 0.5) * (options.area.height / GRID_ROWS);
      const centre = pick ? spotCenter(pick) : { x: 0.5, y: 0.5 };
      spot = spotAt(centre.x + jitterX, centre.y + jitterY, size, options.area);
    } else if (options.placement === 'auto' && grid) {
      let best: Spot | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const candidate of candidates(size, options.area)) {
        const centre = spotCenter(candidate);
        const centrality = 1 - Math.min(1, Math.hypot(centre.x - 0.5, centre.y - 0.5) / 0.5);
        const repeat = previous && distance(candidate, previous) < REPEAT_DISTANCE ? 1 : 0;
        const score = detailUnder(grid, candidate) + CENTRE_PENALTY * centrality + REPEAT_PENALTY * repeat;
        if (score < bestScore - 1e-9) {
          best = candidate;
          bestScore = score;
        }
      }
      spot = best ?? patternSpot(to, size, options.area);
    } else {
      spot = patternSpot(to, size, options.area);
    }
    spots[to] = spot;
    previous = spot;
  }
  spots[0] = spots[1] ?? { x: 0.4, y: 0.4, size: options.size };
  return spots;
};
