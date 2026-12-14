/**
 * Field-level metadata attached with zod's `.meta()`. It is stored in zod's global
 * registry and is emitted by `z.toJSONSchema()`, so API clients see it too.
 */

/** `content` fields carry per-video content; `style` fields are what presets save. */
export type FieldScope = 'content' | 'style';

/** Admin form widget for a field; engines/templates may introduce custom ids. */
export type FieldWidget =
  | 'text'
  | 'textarea'
  | 'number'
  | 'slider'
  | 'switch'
  | 'select'
  | 'segmented'
  | 'color'
  | 'font'
  /** An object whose child objects are shown side by side, fields lined up (e.g. before | after). */
  | 'columns'
  /** An object shown as one compact row whose fields open in a popover (e.g. typography). */
  | 'popover'
  | 'music-track'
  | 'music-region'
  /** `{ startSec, endSec }` of a video slot (see `videoRangeField`). */
  | 'video-range'
  /** `{ enabled, trackId, volume }`: a built-in sound or a library track (see `soundEffectField`). */
  | 'sound-effect'
  /** A library photo or PNG kept with the settings (asset id or null, see `imageAssetField`). */
  | 'image-asset'
  /** A product the video is made for (id or null, see `productField`): the editor's product bar. */
  | 'product'
  /** `{ shadows, midtones, highlights }` of `{ hue, amount }`: Final Cut-like colour wheels. */
  | 'color-wheels'
  /**
   * The per-item settings of a list slot (an array, see `MediaSlotItems`): one row per item with
   * its file and its fields.
   */
  | 'slot-items'
  /**
   * Free-placed text layers (see the Remotion engine's `core/text-layers`): `text-style` is the
   * looks and places every scene shares, edited in the text inspector; `scene-overlay` is one
   * scene's own layout (stored only, edited on the preview frame).
   */
  | 'text-style'
  | 'scene-overlay'
  /** Engine/template specific widgets. */
  | `custom:${string}`;

declare module 'zod' {
  interface GlobalMeta {
    scope?: FieldScope;
    widget?: FieldWidget;
    /** Human-readable labels for enum options, keyed by option value. */
    optionLabels?: Record<string, string>;
    /**
     * Icons for enum options (segmented controls then show icon buttons), keyed by option value.
     * Generic ids the admin maps to its icon set: `layout-rows`, `layout-columns`, `align-top`,
     * `align-middle`, `align-bottom`.
     */
    optionIcons?: Record<string, string>;
    /** What a setting does, in a sentence or two: the admin shows an ⓘ next to the label. */
    hint?: string;
    /** Step for numeric widgets. */
    step?: number;
    /** Unit suffix shown next to numeric widgets (e.g. `s`, `%`). */
    unit?: string;
    /** Bounds of compound widgets, e.g. the allowed fragment length of a `video-range`. */
    limits?: { min: number; max: number };
    /** A list slot's item setting that applies to one kind of file only (e.g. a photo's duration). */
    forKind?: 'image' | 'video';
  }
}

export {};
