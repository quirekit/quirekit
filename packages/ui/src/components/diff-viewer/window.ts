import type { DiffRow } from "./types";

/**
 * @param rows - Original hunk in patch order.
 * @param limit - Visible row budget, or Infinity when expanded.
 * @returns Window containing the first change and a gutter width stable across expansions.
 */
export function diffWindow(rows: readonly DiffRow[], limit: number) {
  let firstChange = -1;
  let lastChange = -1;
  let largestNumber = 1;
  // Scan without spreading potentially tens of thousands of line numbers into Math.max.
  rows.forEach((row, index) => {
    largestNumber = Math.max(largestNumber, row.oldNumber ?? 0, row.newNumber ?? 0);
    if (row.kind === "added" || row.kind === "removed") {
      if (firstChange === -1) firstChange = index;
      lastChange = index;
    }
  });
  // Spend any remaining budget on context without pushing the first change out of view.
  const span = lastChange - firstChange + 1;
  const start = rows.length <= limit || firstChange < 0 ? 0 : Math.min(rows.length - limit,
    Math.max(0, firstChange - Math.floor(Math.max(0, limit - span) / 2)));
  const end = Math.min(rows.length, start + limit);
  return { visible: rows.slice(start, end), before: start, after: rows.length - end, digits: String(largestNumber).length };
}
