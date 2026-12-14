import type {
  FilmstripDto,
  LookPresetId,
  MediaAssetDto,
  MediaSlotGroup,
  MediaWarning,
  MusicTrackDto,
  ProductDto,
  SlotMediaKind,
  StockProviderId,
  TemplateOutput,
  TextLook,
} from '@vgen/shared';
import type { TargetBox } from '@/lib/edit-targets';
import type { FieldSpec } from '@/lib/schema-form';
import type { StageBox } from '@/lib/text-stage';
import type { WaveformSource } from '@/lib/waveform-region';

/** Everything a media slot card shows. */
export interface MediaSlotView {
  readonly key: string;
  readonly kind: SlotMediaKind;
  readonly label: string;
  readonly description: string | null;
  readonly required: boolean;
  readonly multiple: boolean;
  /** Most items a list slot takes. */
  readonly maxItems: number;
  /** List slots read in groups (e.g. before/after pairs); items are labelled by position. */
  readonly group: MediaSlotGroup | null;
  /** A single slot paired with another (before / after): two files at once fill both. */
  readonly paired: boolean;
  readonly accept: string;
  readonly assets: readonly MediaAssetDto[];
  /** Upload in progress (0..1), or null. */
  readonly uploadProgress: number | null;
  readonly error: string | null;
}

/** What the product dialog saves. */
export type ProductDraft = Pick<ProductDto, 'name' | 'price' | 'url' | 'notes'>;

export interface SlotActionView {
  readonly id: string;
  readonly label: string;
  readonly slots: readonly [string, string];
  readonly enabled: boolean;
}

export interface OutputSummary {
  readonly output: TemplateOutput;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly durationSec: number;
  /** Image outputs: how many slides (one per frame). */
  readonly slides: number;
}

export type { MediaWarning };

/** Why the music section shows a hint. */
export type MusicNotice = 'library-empty' | 'no-default' | 'track-loops';

export interface MusicWidgetsView {
  readonly enabled: boolean;
  readonly tracks: readonly MusicTrackDto[];
  readonly defaultTrack: MusicTrackDto | null;
  /** Length of the used fragment: the video duration, or the whole (looping) track. */
  readonly regionSec: number;
  /** Null while there is nothing to draw (no track, or peaks still loading). */
  readonly waveform: WaveformSource | null;
  readonly notice: MusicNotice | null;
}

/** Server-rendered preview frame (engines without a browser player). */
export interface PosterPreviewView {
  readonly url: string | null;
  readonly width: number;
  readonly height: number;
  readonly loading: boolean;
  /** Why there is no (fresh) frame, if anything. */
  readonly message: string | null;
}

/** The video a `video-range` field trims (its slot's current asset). */
export interface VideoRangeSource {
  /** Browser-friendly copy (proxy) of the video. */
  readonly url: string;
  readonly posterUrl: string | null;
  readonly durationSec: number;
  readonly filmstrip: FilmstripDto | null;
}

/** A media group offered by the media dialog for a list slot. */
export interface MediaPickerGroup {
  readonly id: string;
  readonly name: string;
  /** Files of the slot's kind in the group. */
  readonly count: number;
  /** The first file's thumbnail (or preview). */
  readonly previewUrl: string | null;
}

/** A library image chosen in settings (`image-asset` widget). */
export interface SettingsImageView {
  readonly name: string;
  /** The original file (a PNG keeps its transparency). */
  readonly url: string;
}

export interface MediaPickerSlot {
  readonly key: string;
  readonly label: string;
  readonly kind: SlotMediaKind;
  /** How many files can still go in (1 for a single slot: it is replaced; 2 for a pair). */
  readonly room: number;
  /** Two picked files fill the pair (before / after) by file name. */
  readonly paired: boolean;
  /** A list slot's item the picked file replaces (room 1); `null`: picked files are added. */
  readonly replaceIndex: number | null;
}

/** The picker's tabs, as in WordPress: the library first, uploading next to it, then stock services. */
export type PickerTab = 'library' | 'upload' | StockProviderId;

/** The media dialog's type filter: the slot's kind by default, or every file. */
export type PickerKindFilter = 'image' | 'video' | 'all';

/** One file of a list slot with item settings, and the fields of its entry. */
export interface SlotItemView {
  readonly index: number;
  readonly assetId: string;
  readonly kind: 'image' | 'video';
  readonly name: string;
  readonly thumbUrl: string | null;
  readonly durationSec: number | null;
  /** Fields of this item's entry (settings for the other kind of file left out). */
  readonly fields: readonly FieldSpec[];
}

/** A list slot's items, for the `slot-items` widget of its settings array. */
export interface SlotItemsView {
  readonly slotKey: string;
  readonly slotLabel: string;
  readonly items: readonly SlotItemView[];
}

/** A layer the text editor can select in the active scene. */
export interface TextLayerTab {
  readonly id: string;
  readonly label: string;
}

/** The text inspector's view of the selected layer of the active scene. */
export interface TextInspectorView {
  /** The active scene (0-based) and how many there are. */
  readonly scene: number;
  readonly sceneCount: number;
  readonly tabs: readonly TextLayerTab[];
  readonly layerId: string;
  readonly look: TextLook;
  readonly text: string;
  /** The block's text is its own; the call to action and the brand tag have their own fields. */
  readonly textEditable: boolean;
  readonly isBlock: boolean;
  readonly canAddBlock: boolean;
  /** The darkening under this scene's text. */
  readonly scrim: number;
  /** The ready-made look every scene's main text has, if any. */
  readonly preset: LookPresetId | null;
  /** The main text's accent colour (the whole video's accent). */
  readonly accent: string;
  /** The text has Cyrillic letters the chosen font does not draw (a fallback font shows them). */
  readonly missingGlyphs: boolean;
  /** A note under the layer's text (e.g. where the call to action shows). */
  readonly note: string | null;
}

/** A text layer on the frame, measured in composition pixels. */
export interface StageLayerView {
  readonly id: string;
  /** The scene the layer belongs to. */
  readonly scene: number;
  /** The positioned row (its width is the layer's) and the visible box inside. */
  readonly row: StageBox;
  readonly box: StageBox;
}

/** A marked part of the preview frame under the pointer: its settings and its box. */
export interface PreviewTargetView {
  /** The settings group (form section id) and the one field, if marked. */
  readonly section: string;
  readonly field?: string;
  /** The section's title. */
  readonly label: string;
  /** CSS pixels, relative to the box over the player. */
  readonly box: TargetBox;
}
