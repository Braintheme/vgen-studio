// UI types shared by components and composables (lowest layer, no Vue imports).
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

/** One Pixabay photo or video in a search (the media dialog's Pixabay tab, the Media page). */
export interface PixabayTileView {
  /** `photo-123` / `video-123`. */
  readonly key: string;
  readonly id: number;
  readonly type: 'photo' | 'video';
  readonly thumbUrl: string;
  /** Videos: a small clip played on hover. */
  readonly previewUrl: string | null;
  readonly sizeLabel: string;
  readonly durationLabel: string | null;
  readonly author: string;
  readonly pageUrl: string;
  readonly tags: string;
  /** In the library already (imported before). */
  readonly imported: boolean;
  readonly importing: boolean;
  /** Picked in the media dialog. */
  readonly selected: boolean;
}
