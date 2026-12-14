import { UPLOAD_MIME_TYPES, type MediaOrientation } from '@vgen/shared';
import type { SectionLayout } from '@/lib/schema-form';
import type { PickerKindFilter } from '@/features/compose/types';

/** Sections shown before the template's own groups. */
export const LEADING_SECTIONS: readonly SectionLayout[] = [
  { id: 'output', title: 'Format & timing', paths: ['format', 'durationSec', 'fps'] },
];

/** Sections shown after the template's own groups. */
export const TRAILING_SECTIONS: readonly SectionLayout[] = [
  { id: 'style', title: 'Style', paths: ['style'] },
  { id: 'image', title: 'Photo processing', paths: ['imageProcessing'] },
  { id: 'music', title: 'Music', paths: ['music'] },
];

/** Template-defined props without a fixed section land here. */
export const TEMPLATE_ROOTS = ['texts', 'params'] as const;
export const OTHER_SECTION = { id: 'other', title: 'More options' } as const;

/** Props that are not edited by hand. */
export const HIDDEN_PATHS: readonly string[] = ['seed'];

/** Image templates (`output: 'stills'`) have no timing and no sound. */
export const STILLS_HIDDEN_PATHS: readonly string[] = ['durationSec', 'fps', 'music'];

/** Debounce between form edits and preview/draft updates. */
/** Storage scope of the settings form's folded sections (per template id). */
export const COLLAPSED_SCOPE = 'compose';
export const PREVIEW_DEBOUNCE_MS = 200;
export const DRAFT_SAVE_DEBOUNCE_MS = 500;
/** A project batches edits this long before it saves them to the server. */
export const PROJECT_SAVE_DEBOUNCE_MS = 700;

export const ACCEPT_BY_SLOT_KIND = {
  image: UPLOAD_MIME_TYPES.image.join(','),
  video: UPLOAD_MIME_TYPES.video.join(','),
  visual: [...UPLOAD_MIME_TYPES.image, ...UPLOAD_MIME_TYPES.video].join(','),
} as const;

export const QUALITY_OPTIONS = [
  { value: 'social', label: 'Social (recommended)' },
  { value: 'high', label: 'High (archive)' },
] as const;

/** Size of image outputs (slides). */
export const SCALE_OPTIONS = [
  { value: 1, label: '1× (recommended)' },
  { value: 2, label: '2× (twice as large)' },
] as const;

/** Select value for "no preset" (select items cannot hold null). */
export const NO_PRESET_VALUE = 'none';

/** Select value for "no product". */
export const NO_PRODUCT_VALUE = 'none';

/** Select value for "use the library default track". */
export const DEFAULT_TRACK_VALUE = 'library-default';

/** Select value for "the engine's built-in sound" of a sound cue. */
export const BUILT_IN_SOUND_VALUE = 'built-in';

/** The music fragment start is stored with this many decimals (0.1 s). */
export const MUSIC_START_DECIMALS = 1;

/** Title of the single toast that lists what was fixed in a stored draft. */
export const DRAFT_NOTICE_TITLE = 'Your draft was updated';

/** Debounce before asking the worker for a new preview frame (engines without a player). */
export const POSTER_PREVIEW_DEBOUNCE_MS = 800;

/** The media dialog's shape filter (by the size as shown: EXIF orientation applied). */
export const ORIENTATION_OPTIONS: readonly { readonly value: MediaOrientation; readonly label: string }[] = [
  { value: 'horizontal', label: 'Horizontal' },
  { value: 'vertical', label: 'Vertical' },
  { value: 'square', label: 'Square' },
];

/** The media dialog's type filter. */
export const KIND_FILTER_OPTIONS: readonly { readonly value: PickerKindFilter; readonly label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'image', label: 'Photos' },
  { value: 'video', label: 'Videos' },
];

/** Slot keys of the media dialog opened for a settings field (`image-asset`): `field:<path>`. */
export const FIELD_SLOT_PREFIX = 'field:';
