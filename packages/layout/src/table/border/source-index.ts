import type {
  QuireTableCellGeometry,
  QuireTableGeometrySnapshot,
  QuireTableRowGeometry
} from "../types";
import { createQuireTableCellEdgeBoundsResolver } from "./edge-bounds";
import type { SourceCandidateIndex } from "./types";

/**
 * Prepares the lookups shared by every cell edge of one snapshot.
 *
 * @param snapshot - Table snapshot to inspect.
 * @returns Snapshot-wide candidate index.
 */
export function createSourceCandidateIndex(
  snapshot: QuireTableGeometrySnapshot
): SourceCandidateIndex {
  const rowsByIndex = new Map<number, QuireTableRowGeometry[]>();
  const rowOrder = new Map<QuireTableRowGeometry, number>();

  snapshot.rows.forEach((row, order) => {
    rowOrder.set(row, order);
    const rows = rowsByIndex.get(row.rowIndex);
    if (rows === undefined) {
      rowsByIndex.set(row.rowIndex, [row]);
    }
    else {
      rows.push(row);
    }
  });

  return {
    snapshot,
    edgeBounds: createQuireTableCellEdgeBoundsResolver(snapshot),
    rowsByIndex,
    rowOrder
  };
}

/**
 * Finds the row fragments a cell's row span covers, in visual order.
 *
 * Integer spans read the row index directly; other spans keep the full scan so
 * the covered set never depends on rounding.
 *
 * @param index - Snapshot-wide candidate index.
 * @param cell - Cell whose row span is inspected.
 * @returns Covered row fragments in the snapshot's visual order.
 */
export function findRowsCoveredByCell(
  index: SourceCandidateIndex,
  cell: QuireTableCellGeometry
): readonly QuireTableRowGeometry[] {
  const { startRow, rowSpan } = cell.gridRect;

  if (!Number.isInteger(startRow) || !Number.isInteger(rowSpan) || rowSpan > index.rowOrder.size) {
    return index.snapshot.rows.filter((row) => doesCellCoverRow(cell, row.rowIndex));
  }

  const covered: QuireTableRowGeometry[] = [];
  for (let rowIndex = startRow; rowIndex < startRow + rowSpan; rowIndex++) {
    covered.push(...(index.rowsByIndex.get(rowIndex) ?? []));
  }

  return covered.length > 1
    ? covered.sort((left, right) => index.rowOrder.get(left)! - index.rowOrder.get(right)!)
    : covered;
}

/**
 * Checks whether a cell's semantic grid rectangle covers one row.
 *
 * @param cell - Cell fragment to inspect.
 * @param rowIndex - Row index to test.
 * @returns Whether the row belongs to the cell's row span.
 */
function doesCellCoverRow(
  cell: QuireTableCellGeometry,
  rowIndex: number
): boolean {
  return cell.gridRect.startRow <= rowIndex &&
    rowIndex < cell.gridRect.startRow + cell.gridRect.rowSpan;
}
