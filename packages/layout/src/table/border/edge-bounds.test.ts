import { describe, expect, it } from "vitest";
import { createQuireTableBorderCandidates } from "./candidates";
import { createQuireTableCellEdgeBoundsResolver } from "./edge-bounds";
import type {
  QuireTableBorder,
  QuireTableCellGeometry,
  QuireTableGeometrySnapshot,
  QuireTableRowGeometry
} from "../types";

const solid: QuireTableBorder = { style: "single", width: 1, color: null, spacing: null };

/** Grid position and span of one generated cell. */
interface GridCell {
  /** First source row covered by the cell. */
  readonly row: number;
  /** First grid column covered by the cell. */
  readonly column: number;
  /** Number of rows covered by the cell. */
  readonly rowSpan: number;
  /** Number of columns covered by the cell. */
  readonly columnSpan: number;
}

/**
 * Builds a table snapshot from generated grid cells with uneven tracks.
 *
 * @param rowCount - Number of source rows.
 * @param cells - Cells in source order.
 * @param bordered - Whether the table carries source border metadata.
 * @returns Table geometry snapshot.
 */
function createSnapshot(rowCount: number, cells: readonly GridCell[], bordered: boolean): QuireTableGeometrySnapshot {
  const rowTop = (row: number): number => 20 + row * 24 + (row % 3) * 0.5;
  const columnLeft = (column: number): number => 10 + column * 40 + (column % 2) * 3;
  const rows: QuireTableRowGeometry[] = Array.from({ length: rowCount }, (_, row) => ({
    id: `t:row-${row}`, sourceRowId: `row:${row}`, rowIndex: row, isHeader: false, cantSplit: false,
    range: { from: row * 10, to: row * 10 + 9 },
    rect: { x: 10, y: rowTop(row), width: 400, height: rowTop(row + 1) - rowTop(row) }
  }));
  const cellGeometry: QuireTableCellGeometry[] = cells.map((cell, index) => {
    const rect = {
      x: columnLeft(cell.column), y: rowTop(cell.row),
      width: columnLeft(cell.column + cell.columnSpan) - columnLeft(cell.column),
      height: rowTop(cell.row + Math.max(cell.rowSpan, 0)) - rowTop(cell.row)
    };
    return {
      id: `t:cell-${index}`, semanticCellId: `s:${index}`, originExplicitCellId: `c:${index}`, explicitCellIds: [`c:${index}`],
      originCellPos: index, range: { from: index, to: index + 1 }, shading: null, backgroundColor: null,
      borders: bordered && index % 5 === 0 ? { top: solid, right: null, bottom: solid, left: null, insideH: null, insideV: null } : null,
      cellMargins: null, preferredWidth: null,
      gridRect: { startRow: cell.row, rowSpan: cell.rowSpan, startColumn: cell.column, columnSpan: cell.columnSpan },
      rect, contentRect: rect
    };
  });
  return {
    tableId: "t", geometryId: "t", tableRange: { from: 0, to: rowCount * 10 },
    style: { backgroundColor: null, borderColor: "#000000", borderWidth: 1 },
    borders: bordered ? { top: solid, right: solid, bottom: solid, left: solid, insideH: solid, insideV: solid } : null,
    rect: { x: 10, y: 20, width: 400, height: rowTop(rowCount) - 20 },
    tracks: [], rows, cells: cellGeometry
  };
}

/**
 * Generates a grid with deterministic vertical and horizontal merges.
 *
 * @param rowCount - Number of source rows.
 * @param columnCount - Number of grid columns.
 * @returns Cells in source order.
 */
function createMergedGrid(rowCount: number, columnCount: number): GridCell[] {
  const covered = new Set<string>();
  const cells: GridCell[] = [];
  for (let row = 0; row < rowCount; row++) {
    for (let column = 0; column < columnCount; column++) {
      if (covered.has(`${row}:${column}`)) continue;
      const rowSpan = (row * 7 + column * 3) % 11 === 0 ? Math.min(3, rowCount - row) : 1;
      const columnSpan = (row + column * 5) % 9 === 0 && column + 1 < columnCount && !covered.has(`${row}:${column + 1}`) ? 2 : 1;
      for (let r = row; r < row + rowSpan; r++) for (let c = column; c < column + columnSpan; c++) covered.add(`${r}:${c}`);
      cells.push({ row, column, rowSpan, columnSpan });
    }
  }
  return cells;
}

/**
 * Reference outside-edge bounds: whole-table vertical extent and the horizontal
 * extent of every cell sharing a source row, falling back to the whole table.
 *
 * @param snapshot - Table snapshot.
 * @param cell - Cell to classify.
 * @returns Reference bounds.
 */
function referenceBounds(snapshot: QuireTableGeometrySnapshot, cell: QuireTableCellGeometry) {
  const union = (cells: readonly QuireTableCellGeometry[]) => cells.length === 0
    ? { top: 0, right: 0, bottom: 0, left: 0 }
    : {
      top: Math.min(...cells.map((c) => c.rect.y)), right: Math.max(...cells.map((c) => c.rect.x + c.rect.width)),
      bottom: Math.max(...cells.map((c) => c.rect.y + c.rect.height)), left: Math.min(...cells.map((c) => c.rect.x))
    };
  const all = union(snapshot.cells);
  const shared = snapshot.cells.filter((c) =>
    cell.gridRect.startRow < c.gridRect.startRow + c.gridRect.rowSpan
    && c.gridRect.startRow < cell.gridRect.startRow + cell.gridRect.rowSpan);
  const row = union(shared.length > 0 ? shared : snapshot.cells);
  return { top: all.top, right: row.right, bottom: all.bottom, left: row.left };
}

/**
 * Wraps an array so indexed element reads are counted.
 *
 * @param items - Array to observe.
 * @param counter - Mutable read counter.
 * @returns Proxy behaving like the array.
 */
function countReads<T>(items: readonly T[], counter: { reads: number }): readonly T[] {
  return new Proxy(items, {
    get(target, key, receiver) {
      if (typeof key === "string" && /^\d+$/.test(key)) counter.reads++;
      return Reflect.get(target, key, receiver);
    }
  });
}

describe("table cell edge bounds", () => {
  it("matches the row-sharing reference for merged, empty and fractional row spans", () => {
    const merged = createSnapshot(30, createMergedGrid(30, 9), true);
    const irregular = createSnapshot(6, [
      { row: 0, column: 0, rowSpan: 2, columnSpan: 1 }, { row: 1, column: 1, rowSpan: 0, columnSpan: 2 },
      { row: 2.5, column: 3, rowSpan: 1, columnSpan: 1 }, { row: 4, column: 0, rowSpan: 2, columnSpan: 4 }
    ], true);
    for (const snapshot of [merged, irregular]) {
      const resolve = createQuireTableCellEdgeBoundsResolver(snapshot);
      for (const cell of snapshot.cells) expect(resolve(cell)).toEqual(referenceBounds(snapshot, cell));
    }
  });

  it("reads each cell and row a bounded number of times while collecting border candidates", () => {
    for (const bordered of [true, false]) {
      const snapshot = createSnapshot(60, createMergedGrid(60, 12), bordered);
      const cellReads = { reads: 0 }, rowReads = { reads: 0 };
      createQuireTableBorderCandidates({
        ...snapshot,
        cells: countReads(snapshot.cells, cellReads),
        rows: countReads(snapshot.rows, rowReads)
      });
      expect(cellReads.reads).toBeLessThan(snapshot.cells.length * 12);
      expect(rowReads.reads).toBeLessThan(snapshot.rows.length * 12);
    }
  });
});
