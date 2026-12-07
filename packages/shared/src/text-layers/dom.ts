// How an engine marks drawn text layers in the preview player's DOM, so the admin's on-frame
// editor can find them (engine-agnostic: the editor never imports an engine).

/** The positioned row of a layer: its id (`main`, `cta`, `brand` or a block id). */
export const TEXT_LAYER_ATTRIBUTE = 'data-text-layer';
/** The visible box inside the row (its text and plate): the layer id again. */
export const TEXT_BOX_ATTRIBUTE = 'data-text-layer-box';
/** On the box: the index of the scene the layer belongs to (two show during a crossfade). */
export const TEXT_GROUP_ATTRIBUTE = 'data-text-layer-group';

/**
 * Where a template with text layers keeps them (`params.text`: the `text-style` field; scene
 * entries with `text` and `overlay` at `params.scenes`; the call to action and brand tag texts).
 * The admin's editor reads and writes these paths.
 */
export const TEXT_LAYER_PATHS = {
  style: 'params.text',
  scenes: 'params.scenes',
  cta: 'texts.cta',
  brand: 'texts.brand',
} as const;
