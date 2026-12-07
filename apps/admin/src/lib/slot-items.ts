// Pure: keeping a list slot's per-item settings (see `MediaSlotItems`) in step with its files.
import { cloneJson } from './utils';

/**
 * The settings array after the slot's files went from `before` to `after` (added, removed,
 * moved, sorted): each file keeps its own entry; a new file gets a copy of `blank`. Files are
 * told apart by id (a list never holds one file twice).
 */
export const reorderItemSettings = (
  before: readonly string[],
  after: readonly string[],
  entries: readonly unknown[],
  blank: unknown,
): unknown[] =>
  after.map((id) => {
    const index = before.indexOf(id);
    const entry = index >= 0 ? entries[index] : undefined;
    // JSON copies: form values are reactive proxies, which `structuredClone` refuses.
    return cloneJson(entry ?? blank);
  });

/** Whether two id lists are the same, in the same order. */
export const sameIds = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);
