// Pure: keeping a list slot's per-item settings (see `MediaSlotItems`) in step with its files.
import { cloneJson } from './utils';

/** The file ids a slot holds (one file, a list or nothing), as a list. */
export const slotIds = (value: string | readonly string[] | null | undefined): string[] =>
  value === null || value === undefined ? [] : typeof value === 'string' ? [value] : [...value];

/**
 * The settings array after the slot's files went from `before` to `after` (added, removed,
 * moved, sorted, replaced): each file keeps its own entry; the file put at `replacedAt` (the
 * "Replace" action) takes the entry of the file it replaced; any other new file gets a copy of
 * `blank`.
 * Files are told apart by id (a list never holds one file twice). Entries stored while the list
 * was empty go to the first files added.
 */
export const reorderItemSettings = (
  before: readonly string[],
  after: readonly string[],
  entries: readonly unknown[],
  blank: unknown,
  replacedAt?: number,
): unknown[] =>
  after.map((id, position) => {
    const index = before.indexOf(id);
    const replaced = position === replacedAt && index < 0;
    // No files before: entries made without them (e.g. text typed first) go to the new files in order.
    const entry =
      before.length === 0 || replaced ? entries[position] : index >= 0 ? entries[index] : undefined;
    // JSON copies: form values are reactive proxies, which `structuredClone` refuses.
    return cloneJson(entry ?? blank);
  });

/** Whether two id lists are the same, in the same order. */
export const sameIds = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);
