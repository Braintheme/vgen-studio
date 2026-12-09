/** Dot-separated path into template props, e.g. `texts.title` or `params.revealEffect`. */
export type PropPath = string;

/** Shows a group (or a field) only while another field holds one of the given values. */
export interface UiVisibleWhen {
  readonly field: PropPath;
  readonly equals: readonly (string | number | boolean)[];
}

/**
 * Several fields of a group as one compact row that opens them in a popover. For flat fields whose
 * stored values must stay where they are; new settings can use an object with `widget: 'popover'`.
 */
export interface UiFieldPopover {
  readonly id: string;
  readonly label: string;
  readonly fields: readonly PropPath[];
}

/**
 * Settings that belong to one choice field (a select), e.g. the direction of the chosen slider: a
 * button beside the select, on the same line, opens them in a popover.
 */
export interface UiSideSettings {
  /** The select, one of the group's `fields`. */
  readonly field: PropPath;
  readonly label: string;
  readonly fields: readonly PropPath[];
  /** The button shows only while the condition holds. */
  readonly visibleWhen?: UiVisibleWhen;
}

export interface UiFieldGroup {
  readonly id: string;
  readonly label: string;
  readonly fields: readonly PropPath[];
  readonly sideSettings?: readonly UiSideSettings[];
  /** Compact rows, shown after `fields`. */
  readonly popovers?: readonly UiFieldPopover[];
  readonly collapsed?: boolean;
  /** Hidden (its fields have no effect) unless the condition holds, e.g. another finale. */
  readonly visibleWhen?: UiVisibleWhen;
  /** Fields of the group (`fields`) hidden while their condition does not hold: they have no effect then. */
  readonly fieldsWhen?: Readonly<Record<PropPath, UiVisibleWhen>>;
  /** The group's header gets a "Reset" button: its fields back to the template defaults. */
  readonly resettable?: boolean;
}

export type UiSlotAction = {
  readonly type: 'swap';
  readonly slots: readonly [string, string];
  readonly label: string;
};

/** Optional presentation hints for the admin form; never required for rendering. */
export interface UiHints {
  readonly groups?: readonly UiFieldGroup[];
  readonly slotActions?: readonly UiSlotAction[];
  readonly hiddenFields?: readonly PropPath[];
}
