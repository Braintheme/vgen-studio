// Pure timeline of the preset reel (no React): composition + manifest + tests.
// Timings come from the reference (references/2, 59.94 fps, see breakdown.md). The clip,
// the screenshots and the card holds are chosen by the user, so the length is derived.

/** Seconds. */
export const TIMING = {
  /** A seam is centered on its section boundary (punch zoom: ~0.25 s out, ~0.25 s in). */
  seam: 0.5,
  /** Punch-in on the camera screen (f612-622: ~10 frames). */
  punchIn: 0.2,
  /** The punch-in must leave this much of the clip after it. */
  punchInTail: 0.3,
  /** The title leaves with the punch-in. */
  titleOut: 0.18,
  /** The card photo settles inside its window after the cut. */
  cardSettle: 0.7,
} as const;

export interface Span {
  readonly from: number;
  /** Exclusive. */
  readonly to: number;
}

export interface ReelTimelineInput {
  readonly fps: number;
  /** Length of the chosen clip fragment. */
  readonly clipSec: number;
  readonly screens: number;
  readonly screenSec: number;
  /** False drops the settings section: the clip goes straight into the finale. */
  readonly showSettings?: boolean;
  readonly beforeHoldSec: number;
  /** Length of the before/after reveal; 0 = a cut. */
  readonly revealSec: number;
  readonly afterHoldSec: number;
  /** Punch-in moment, seconds into the clip, or null. */
  readonly punchInAtSec: number | null;
  /** The shutter clicks this long before the zoom out of the clip starts. */
  readonly shutterBeforeSec: number;
  /** Another finale's own length (the palette process), replacing the card's holds and reveal. */
  readonly finaleSec?: number | null;
  /**
   * What the card shows: one before/after pair (the default), several pairs one after another
   * (each with its reveal, hard cuts between pairs), or edited photos only.
   */
  readonly photoSet?: PhotoSet;
  /** Pairs or photos in the list (list modes). */
  readonly items?: number;
  /** How long each photo shows (`photos`). */
  readonly photoSec?: number;
  /** Length of the change between photos (`photos`); 0 = a cut. Default: `PHOTO_FADE_SEC`. */
  readonly photoFadeSec?: number;
}

export const PHOTO_SETS = ['pair', 'pairs', 'photos'] as const;
export type PhotoSet = (typeof PHOTO_SETS)[number];

/** One shown item of the card: a pair (its reveal starts at `reveal`) or a photo. */
export interface CardItem {
  /** Absolute frames; `to` exclusive. */
  readonly from: number;
  readonly to: number;
  /** Absolute start of the item's before/after reveal (`null` for a photo). */
  readonly reveal: number | null;
}

export interface ReelTimeline {
  readonly totalFrames: number;
  readonly clip: Span;
  /** Empty (`from` = `to`) when the settings section is dropped. */
  readonly settings: Span;
  readonly card: Span;
  readonly seamFrames: number;
  readonly screenFrames: number;
  readonly screens: number;
  /** Null when there is no punch-in (off, or too late in the clip). */
  readonly punchIn: { readonly from: number; readonly duration: number } | null;
  /** The title leaves with the punch-in, otherwise it rides the seam out with the clip. */
  readonly titleExit: number | null;
  /** The first item's reveal (posters, the palette finale's placeholder). */
  readonly reveal: { readonly from: number; readonly duration: number };
  /** The card's items in order (one for a single pair; empty for the palette finale). */
  readonly items: readonly CardItem[];
  /** The change between photos (`photos`), frames; 0 = a cut. */
  readonly photoFadeFrames: number;
  /** Start of the shutter sound. */
  readonly shutterAt: number;
  /**
   * Start of the swoosh: with the before/after wipe inside the card (a hair early, so the
   * sound's attack lands on the first movement). Start-aligned, so a long library swoosh
   * never spills back into the cut to the card.
   */
  readonly swooshAt: number;
  /** Every reveal's swoosh (one per pair); empty for photos only. */
  readonly swooshAts: readonly number[];
}

/** The swoosh starts this many frames before the wipe. */
const SWOOSH_LEAD_FRAMES = 2;
/** Crossfade between photos (photos only), seconds. */
export const PHOTO_FADE_SEC = 0.35;

export const reelTimeline = (input: ReelTimelineInput): ReelTimeline => {
  const frames = (sec: number): number => Math.round(sec * input.fps);
  /** A chosen length in frames: at least one, or none at all for 0. */
  const lengthOf = (sec: number): number => (sec <= 0 ? 0 : Math.max(1, frames(sec)));
  const seamFrames = frames(TIMING.seam);
  const clipFrames = Math.max(1, frames(input.clipSec));
  const screens = Math.max(1, input.screens);
  const screenFrames = Math.max(1, frames(input.screenSec));
  const clip = { from: 0, to: clipFrames };
  const settingsFrames = input.showSettings === false ? 0 : screens * screenFrames;
  const settings = { from: clip.to, to: clip.to + settingsFrames };
  const before = frames(input.beforeHoldSec);
  const revealFrames = lengthOf(input.revealSec);
  const finale = input.finaleSec ?? null;
  const photoSet = input.photoSet ?? 'pair';
  const count = photoSet === 'pair' ? 1 : Math.max(1, input.items ?? 1);
  const itemFrames =
    photoSet === 'photos'
      ? Math.max(1, frames(input.photoSec ?? 1))
      : before + revealFrames + frames(input.afterHoldSec);
  const items: CardItem[] =
    finale === null
      ? Array.from({ length: count }, (_, index) => {
          const from = settings.to + index * itemFrames;
          return { from, to: from + itemFrames, reveal: photoSet === 'photos' ? null : from + before };
        })
      : [];
  const card =
    finale === null
      ? { from: settings.to, to: settings.to + count * itemFrames }
      : { from: settings.to, to: settings.to + Math.max(1, frames(finale)) };
  const firstReveal = items[0]?.reveal ?? null;
  const reveal =
    firstReveal !== null ? { from: firstReveal, duration: revealFrames } : { from: card.from, duration: 1 };
  const swooshAts = items.flatMap((item) =>
    item.reveal === null ? [] : [Math.max(item.from, item.reveal - SWOOSH_LEAD_FRAMES)],
  );

  const punchFrames = frames(TIMING.punchIn);
  const punchFrom = input.punchInAtSec === null ? null : frames(input.punchInAtSec);
  const punchIn =
    punchFrom !== null && punchFrom + punchFrames + frames(TIMING.punchInTail) <= clip.to
      ? { from: punchFrom, duration: punchFrames }
      : null;

  return {
    totalFrames: card.to,
    clip,
    settings,
    card,
    seamFrames,
    screenFrames,
    screens,
    punchIn,
    titleExit: punchIn ? punchIn.from : null,
    reveal,
    items,
    photoFadeFrames: Math.min(Math.round(itemFrames / 2), lengthOf(input.photoFadeSec ?? PHOTO_FADE_SEC)),
    // Click, then the zoom out of the clip (the seam starts half a seam before the cut).
    shutterAt: Math.max(0, clip.to - Math.round(seamFrames / 2) - frames(input.shutterBeforeSec)),
    swooshAt: Math.max(card.from, reveal.from - SWOOSH_LEAD_FRAMES),
    swooshAts,
  };
};

/** The card item showing at an absolute frame (the last one past the end). */
export const cardItemAt = (frame: number, timeline: ReelTimeline): number => {
  const index = timeline.items.findIndex((item) => frame < item.to);
  return index === -1 ? Math.max(0, timeline.items.length - 1) : index;
};

/** Which screenshot shows at a frame local to the settings section (hard switches). */
export const screenIndexAt = (localFrame: number, timeline: ReelTimeline): number =>
  Math.min(timeline.screens - 1, Math.max(0, Math.floor(localFrame / timeline.screenFrames)));
