import type { WordTableSemanticCellRef } from "../../map";

/** Relationship between one cell edge and one region instance. */
export type WordTableRegionEdgeState = "boundary" | "inside" | "outside";

/** Physical cell edges addressed by region-relative border mapping. */
export type WordTableCellEdge = "top" | "right" | "bottom" | "left";

export const allBoundary: Readonly<Record<WordTableCellEdge, WordTableRegionEdgeState>> = Object.freeze({
  top: "boundary",
  right: "boundary",
  bottom: "boundary",
  left: "boundary"
});

/**
 * Edge states for the whole table treated as one region.
 *
 * @param cell - Semantic cell.
 * @param lastRow - Last grid row index.
 * @param isFirstCell - Whether the origin is its row's first cell.
 * @param isLastCell - Whether the origin is its row's last cell.
 * @returns Edge states.
 */
export function wholeTableEdges(
  cell: WordTableSemanticCellRef,
  lastRow: number,
  isFirstCell: boolean,
  isLastCell: boolean
): Readonly<Record<WordTableCellEdge, WordTableRegionEdgeState>> {
  return rowSpanEdges(cell, 0, lastRow, isFirstCell, isLastCell);
}

/**
 * Edge states for a region spanning full rows `[regionTop, regionBottom]`.
 *
 * @param cell - Semantic cell.
 * @param regionTop - First row of the region.
 * @param regionBottom - Last row of the region.
 * @param isFirstCell - Whether the origin is its row's first cell.
 * @param isLastCell - Whether the origin is its row's last cell.
 * @returns Edge states.
 */
export function rowSpanEdges(
  cell: WordTableSemanticCellRef,
  regionTop: number,
  regionBottom: number,
  isFirstCell: boolean,
  isLastCell: boolean
): Readonly<Record<WordTableCellEdge, WordTableRegionEdgeState>> {
  const top = cell.rect.startRow;
  const bottom = top + cell.rect.rowSpan - 1;
  return {
    top: top < regionTop ? "outside" : top === regionTop ? "boundary" : "inside",
    bottom: bottom > regionBottom ? "outside" : bottom === regionBottom ? "boundary" : "inside",
    left: isFirstCell ? "boundary" : "inside",
    right: isLastCell ? "boundary" : "inside"
  };
}

/**
 * Edge states for a region spanning full columns across every row.
 *
 * @param cell - Semantic cell.
 * @param lastRow - Last grid row index.
 * @param leftBoundary - Whether the cell's left edge bounds the region.
 * @param rightBoundary - Whether the cell's right edge bounds the region.
 * @returns Edge states.
 */
export function columnEdges(
  cell: WordTableSemanticCellRef,
  lastRow: number,
  leftBoundary: boolean,
  rightBoundary: boolean
): Readonly<Record<WordTableCellEdge, WordTableRegionEdgeState>> {
  const top = cell.rect.startRow;
  const bottom = top + cell.rect.rowSpan - 1;
  return {
    top: top === 0 ? "boundary" : "inside",
    bottom: bottom === lastRow ? "boundary" : "inside",
    left: leftBoundary ? "boundary" : "inside",
    right: rightBoundary ? "boundary" : "inside"
  };
}
