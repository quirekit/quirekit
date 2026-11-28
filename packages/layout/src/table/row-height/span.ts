/** Adds a spanning cell's deficit to the last covered row allowed to grow.
 * @param heights - Mutable resolved row heights. @param start - First covered row.
 * @param end - Exclusive last covered row. @param required - Required total height.
 * @param canGrow - Whether a covered row permits growth. */
export function growQuireTableSpanHeight(heights: number[], start: number, end: number, required: number,
  canGrow: (row: number) => boolean): void {
  const deficit = required - heights.slice(start, end).reduce((sum, n) => sum + n, 0);
  if (deficit <= 0) return;
  for (let row = end - 1; row >= start; row--) {
    if (canGrow(row)) { heights[row] = (heights[row] ?? 0) + deficit; return; }
  }
}
