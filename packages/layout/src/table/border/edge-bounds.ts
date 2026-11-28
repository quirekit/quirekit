import type {
  QuireTableCellGeometry,
  QuireTableGeometrySnapshot
} from "../types";
import type {
  QuireTableCellEdgeBounds,
  QuireTableCellEdgeBoundsResolver
} from "./types";

/** Horizontal extent of the cells covering one source row. */
interface RowExtent {
  /** Leftmost cell edge on the row. */
  left: number;
  /** Rightmost cell edge on the row. */
  right: number;
}

/**
 * Prepares outside-edge bounds for every cell of one table snapshot.
 *
 * The vertical bounds are the union of all visible cells; the horizontal bounds
 * are the union of the cells sharing at least one source row with the inspected
 * cell, falling back to all cells. Both are computed once per snapshot so border
 * collection stays linear in the number of cells.
 *
 * @param snapshot - Table snapshot containing page-local cells and rows.
 * @returns Resolver returning the bounds used for one cell's outside-edge checks.
 */
export function createQuireTableCellEdgeBoundsResolver(
  snapshot: QuireTableGeometrySnapshot
): QuireTableCellEdgeBoundsResolver {
  const cells = snapshot.cells;
  const tableBounds = unionTableCellRects(cells);
  const rowExtents = createRowExtents(cells);

  return (cell) => {
    const rowBounds = rowExtents === null
      ? unionSharedRowCells(cells, cell, tableBounds)
      : unionRowExtents(rowExtents, cell, tableBounds);

    return {
      top: tableBounds.top,
      right: rowBounds.right,
      bottom: tableBounds.bottom,
      left: rowBounds.left
    };
  };
}

/**
 * Indexes the horizontal extent of each integer source row.
 *
 * Two half-open integer row ranges overlap exactly when they share a row, so
 * the per-row union answers every row-sharing query. Fractional or empty spans
 * break that equivalence; those snapshots use the direct scan instead.
 *
 * @param cells - Visible cell fragments.
 * @returns Row extents keyed by row index, or null when the index is not exact.
 */
function createRowExtents(
  cells: readonly QuireTableCellGeometry[]
): ReadonlyMap<number, RowExtent> | null {
  const extents = new Map<number, RowExtent>();

  for (const cell of cells) {
    const { startRow, rowSpan } = cell.gridRect;
    if (!Number.isInteger(startRow) || !Number.isInteger(rowSpan) || rowSpan <= 0) {
      return null;
    }

    const left = cell.rect.x;
    const right = cell.rect.x + cell.rect.width;
    for (let row = startRow; row < startRow + rowSpan; row++) {
      const extent = extents.get(row);
      if (extent === undefined) {
        extents.set(row, { left, right });
      }
      else {
        extent.left = Math.min(extent.left, left);
        extent.right = Math.max(extent.right, right);
      }
    }
  }

  return extents;
}

/**
 * Unions the indexed extents of the rows a cell covers.
 *
 * @param extents - Row extents keyed by row index.
 * @param cell - Cell whose rows are inspected.
 * @param fallback - Whole-table bounds used when no row is covered.
 * @returns Horizontal bounds of the row-sharing cells.
 */
function unionRowExtents(
  extents: ReadonlyMap<number, RowExtent>,
  cell: QuireTableCellGeometry,
  fallback: QuireTableCellEdgeBounds
): RowExtent {
  const { startRow, rowSpan } = cell.gridRect;
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let found = false;

  for (let row = startRow; row < startRow + rowSpan; row++) {
    const extent = extents.get(row);
    if (extent !== undefined) {
      left = found ? Math.min(left, extent.left) : extent.left;
      right = found ? Math.max(right, extent.right) : extent.right;
      found = true;
    }
  }

  return found ? { left, right } : { left: fallback.left, right: fallback.right };
}

/**
 * Unions the cells sharing a source row by scanning every cell.
 *
 * @param cells - Visible cell fragments.
 * @param cell - Cell whose rows are inspected.
 * @param fallback - Whole-table bounds used when no cell shares a row.
 * @returns Horizontal bounds of the row-sharing cells.
 */
function unionSharedRowCells(
  cells: readonly QuireTableCellGeometry[],
  cell: QuireTableCellGeometry,
  fallback: QuireTableCellEdgeBounds
): RowExtent {
  const shared = cells.filter((candidate) =>
    doTableCellsCoverAnySharedRow(cell, candidate)
  );

  return shared.length > 0 ? unionTableCellRects(shared) : { left: fallback.left, right: fallback.right };
}

/**
 * Computes physical edge bounds for a group of visible table cells.
 *
 * @param cells - Cell fragments to union.
 * @returns Edge bounds for the supplied cells.
 */
function unionTableCellRects(
  cells: readonly QuireTableCellGeometry[]
): QuireTableCellEdgeBounds {
  if (cells.length === 0) {
    return {
      top: 0,
      right: 0,
      bottom: 0,
      left: 0
    };
  }

  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  let left = Number.POSITIVE_INFINITY;
  for (const cell of cells) {
    top = Math.min(top, cell.rect.y);
    right = Math.max(right, cell.rect.x + cell.rect.width);
    bottom = Math.max(bottom, cell.rect.y + cell.rect.height);
    left = Math.min(left, cell.rect.x);
  }

  return { top, right, bottom, left };
}

/**
 * Checks whether two table cells visually cover at least one source row.
 *
 * @param left - First cell fragment.
 * @param right - Second cell fragment.
 * @returns Whether the cells share any source row index.
 */
function doTableCellsCoverAnySharedRow(
  left: QuireTableCellGeometry,
  right: QuireTableCellGeometry
): boolean {
  const leftStart = left.gridRect.startRow;
  const leftEnd = left.gridRect.startRow + left.gridRect.rowSpan;
  const rightStart = right.gridRect.startRow;
  const rightEnd = right.gridRect.startRow + right.gridRect.rowSpan;

  return leftStart < rightEnd && rightStart < leftEnd;
}
