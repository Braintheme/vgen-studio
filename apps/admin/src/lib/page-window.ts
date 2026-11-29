// Which page numbers a pager shows: the first, the last and a few around the current one, with
// gaps (`null`) between them: 1 … 4 5 6 … 20.

/** Pages shown on each side of the current one. */
const AROUND = 1;

export const pageWindow = (page: number, pageCount: number): (number | null)[] => {
  const pages: (number | null)[] = [];
  for (let candidate = 1; candidate <= pageCount; candidate += 1) {
    const near = Math.abs(candidate - page) <= AROUND;
    if (candidate === 1 || candidate === pageCount || near) {
      pages.push(candidate);
    } else if (pages.at(-1) !== null) {
      pages.push(null);
    }
  }
  // A gap of a single page shows that page instead.
  return pages.map((entry, index) => {
    if (entry !== null) return entry;
    const before = pages[index - 1];
    const after = pages[index + 1];
    return typeof before === 'number' && typeof after === 'number' && after - before === 2
      ? before + 1
      : null;
  });
};
