import type { QuireTableCellGeometry } from "../types";

/** Tolerance for deciding whether a page part opens where the cell's content begins. */
const partEpsilon = 0.001;

/**
 * Resolves how far a vertically aligned single-row cell's laid-out content sits below its top-aligned position.
 * Table layout aligns content within the whole row; pagination and page parts work from the top-aligned position.
 * Cells spanning several rows keep their laid-out position.
 *
 * @param cell - Cell geometry in source-flow coordinates.
 * @returns Alignment offset in CSS pixels, or 0 when the cell is top-aligned, spans rows or fills its row.
 */
export function resolveQuireTableCellAlignmentOffset(cell: QuireTableCellGeometry): number {
  if (cell.gridRect.rowSpan > 1 || cell.contentLayoutRect === undefined) return 0;
  return Math.max(0, cell.contentLayoutRect.y - cell.contentRect.y);
}

/**
 * Places a cell's content in one page part of its row, as Word does: the part where the content begins aligns the
 * content shown there within that part's frame, and every later part continues at the top. A row on one page is its
 * own first part, so the result there equals the whole-row alignment.
 *
 * @param cell - Cell geometry in source-flow coordinates, aligned within the whole row.
 * @param part - Source-flow band of the row accepted by the page part, in the cell frame's coordinates.
 * @returns Shift to add to the laid-out content position on this part; 0 when the cell keeps its laid-out position.
 */
export function resolveQuireTableCellPartShift(
  cell: QuireTableCellGeometry,
  part: { readonly top: number; readonly bottom: number }
): number {
  const offset = resolveQuireTableCellAlignmentOffset(cell);
  if (offset === 0) return 0;
  // Phase 1: recover the measured content height from the whole-row alignment the layout applied.
  const top = cell.contentRect.y;
  const height = cell.contentRect.height - (cell.verticalAlign === "center" ? 2 * offset : offset);
  if (part.top > top + partEpsilon) return -offset;
  // Phase 2: align the content shown on this part within the part's frame, clipped where the row breaks.
  const frameBottom = Math.min(top + cell.contentRect.height, part.bottom);
  const shown = Math.max(0, Math.min(top + height, part.bottom) - top);
  const free = Math.max(0, frameBottom - top - shown);
  return (cell.verticalAlign === "center" ? free / 2 : free) - offset;
}
