// How an engine marks what drew a part of the preview frame, so the admin can jump from that part
// to its settings (hover the preview, click the pencil). Engine-agnostic: the admin never imports
// an engine. Marks are plain attributes: renders are unchanged.

/** On the element that wraps a part of the frame: the id of its settings group (`ui.groups[].id`). */
export const EDIT_SECTION_ATTRIBUTE = 'data-edit-section';
/** Optional, next to the section: the path of the one field the part stands for (`texts.x`). */
export const EDIT_FIELD_ATTRIBUTE = 'data-edit-field';

/** Where a part of the frame is set up. */
export interface EditTargetRef {
  readonly section: string;
  readonly field?: string;
}
