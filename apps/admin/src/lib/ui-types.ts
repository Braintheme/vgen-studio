// UI types shared by components and composables (lowest layer, no Vue imports).
import type { FilmstripDto, StockProviderId } from '@vgen/shared';

export type ConfirmTone = 'default' | 'destructive';

export interface SelectOption<T extends string = string> {
  readonly value: T;
  readonly label: string;
}

/** A sidebar navigation entry. `icon` is a Vue component (e.g. a lucide icon). */
export interface NavItem {
  readonly title: string;
  readonly to: string;
  readonly icon: object;
}

/** A tint on a colour wheel (Final Cut-like): hue around it, amount from the centre out. */
export interface WheelValue {
  /** Degrees, 0 = red at the top, clockwise. */
  readonly hue: number;
  /** 0..100. */
  readonly amount: number;
}

/** One uploaded file in the media library (page grid or a slot's picker). */
export interface MediaTileView {
  readonly id: string;
  readonly kind: 'image' | 'video' | 'audio';
  readonly name: string;
  /** The small grid image (the preview for files uploaded before thumbnails). */
  readonly thumbUrl: string | null;
  readonly sizeLabel: string;
  readonly dateLabel: string;
  /** Videos only. */
  readonly durationLabel: string | null;
  /** Renders whose settings use the file (their videos stay; re-rendering needs the file). */
  readonly renderCount: number;
  /** Projects whose media include the file (they keep it from "Clean up unused"). */
  readonly projectCount: number;
  /** Media groups holding the file. */
  readonly groupCount: number;
  /** Templates whose current draft holds the file. */
  readonly draftTemplates: readonly string[];
  readonly selected: boolean;
  /** Shown but not selectable (e.g. a video in a photo slot's dialog). */
  readonly disabledReason?: string;
}

/** A library file opened large (the media preview): the photo, or the video with its trimmer. */
export interface MediaPreviewView {
  readonly id: string;
  readonly kind: 'image' | 'video';
  readonly name: string;
  /** Photos: the ~1600 px preview (the original without one). */
  readonly imageUrl: string | null;
  readonly originalUrl: string;
  /** Videos: the H.264 proxy (the original without one). */
  readonly videoUrl: string | null;
  readonly posterUrl: string | null;
  /** Videos: 0 while unknown. */
  readonly durationSec: number;
  readonly filmstrip: FilmstripDto | null;
  readonly sizeLabel: string;
  /** "4000 × 3000", or null while unknown. */
  readonly dimensionsLabel: string | null;
  readonly dateLabel: string;
  readonly durationLabel: string | null;
  readonly selected: boolean;
  /** Shown but not selectable (e.g. a video in a photo slot's dialog). */
  readonly disabledReason?: string;
}

/** How a long list of files is shown: numbered pages, or (after "Load more") one growing list. */
export type ListPagingMode = 'pages' | 'scroll';

/** One stock photo or video in a search (the media dialog's stock tab, the Media page). */
export interface StockTileView {
  /** `pixabay:video:123`. */
  readonly key: string;
  readonly provider: StockProviderId;
  readonly id: string;
  readonly type: 'photo' | 'video';
  readonly thumbUrl: string;
  /** Photos: a larger image; videos: a clip the API serves with seeking. */
  readonly previewUrl: string;
  readonly sizeLabel: string;
  readonly durationSec: number | null;
  readonly durationLabel: string | null;
  readonly author: string;
  readonly pageUrl: string;
  readonly tags: string;
  /** The library file of the whole file (imported before), else null. */
  readonly assetId: string | null;
  /** An import of the file (or a part of it) is running. */
  readonly importing: boolean;
  /** Picked in the media dialog. */
  readonly selected: boolean;
}
