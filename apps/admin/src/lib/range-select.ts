// Shift-click selection over a list of files (pure): everything between the last clicked file
// (the anchor) and the clicked one joins the selection, in the order from the anchor.

export interface RangeSelectInput {
  /** Ids in the order they are shown. */
  readonly order: readonly string[];
  readonly selected: readonly string[];
  /** The last file clicked without Shift (or `null`). */
  readonly anchor: string | null;
  readonly target: string;
  /** Most files the selection may hold (`Infinity`: no limit). */
  readonly room: number;
  /** Files that cannot be selected (another kind than the slot takes). */
  readonly disabled?: ReadonlySet<string>;
}

/** The selection after a Shift-click; `null` when there is no range (no anchor on screen). */
export const rangeSelect = (input: RangeSelectInput): string[] | null => {
  const from = input.anchor === null ? -1 : input.order.indexOf(input.anchor);
  const to = input.order.indexOf(input.target);
  if (from < 0 || to < 0) return null;
  const step = to >= from ? 1 : -1;
  const range: string[] = [];
  for (let index = from; index !== to + step; index += step) {
    const id = input.order[index];
    if (id !== undefined && !input.disabled?.has(id)) range.push(id);
  }
  const merged = [...input.selected, ...range.filter((id) => !input.selected.includes(id))];
  return merged.slice(0, Math.max(0, input.room));
};
