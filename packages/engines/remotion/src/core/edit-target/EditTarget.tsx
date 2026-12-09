import { EDIT_FIELD_ATTRIBUTE, EDIT_SECTION_ATTRIBUTE } from '@vgen/shared';
import type React from 'react';

export interface EditTargetProps {
  /** The settings group (`ui.groups[].id`) that sets up what `children` draw. */
  readonly section: string;
  /** The one field they stand for, if any (e.g. `texts.settingsFooter`). */
  readonly field?: string;
  readonly children: React.ReactNode;
}

/**
 * Marks a part of the frame for the admin's "jump to settings" (hover the preview, click the
 * pencil). `display: contents`: no box of its own, so layout and pixels stay exactly the same.
 */
export const EditTarget: React.FC<EditTargetProps> = ({ section, field, children }) => (
  <div
    style={{ display: 'contents' }}
    {...{ [EDIT_SECTION_ATTRIBUTE]: section }}
    {...(field ? { [EDIT_FIELD_ATTRIBUTE]: field } : {})}
  >
    {children}
  </div>
);
