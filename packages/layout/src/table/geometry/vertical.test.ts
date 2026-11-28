import { describe, expect, it } from "vitest";
import { layoutQuireTableGeometry } from "../geometry";
import type { QuireTableLayoutInput, QuireTableSource, QuireTableSourceCell } from "../types";

/**
 * Creates one single-slot cell, optionally spanning rows.
 *
 * @param row - Zero-based start row.
 * @param column - Zero-based column.
 * @param rowSpan - Covered rows.
 * @returns Normalized source cell.
 */
function cell(row: number, column: number, rowSpan = 1): QuireTableSourceCell {
  const id = `cell:${row}:${column}`;
  const position = 2 + (row * 2 + column) * 4;
  return {
    id, originExplicitCellId: id, explicitCellIds: [id], originCellPos: position,
    gridRect: { startRow: row, rowSpan, startColumn: column, columnSpan: 1 },
    contentRange: { from: position, to: position + 3 }, shading: null, backgroundColor: null,
    borders: null, cellMargins: null, preferredWidth: null, noWrap: null, verticalAlign: null, formatted: null
  };
}

/**
 * Creates a two-row, two-column fixed table with the given cells.
 *
 * @param cells - Semantic cells in source order.
 * @returns Normalized table source.
 */
function source(cells: readonly QuireTableSourceCell[]): QuireTableSource {
  const row = (rowIndex: number) => ({
    id: `row-${rowIndex}`, rowIndex, rowPos: 1 + rowIndex * 9,
    gridBefore: { side: "before" as const, startColumn: 0, columnSpan: 0 },
    gridAfter: { side: "after" as const, startColumn: 2, columnSpan: 0 },
    isHeader: false, height: null, cantSplit: false, cellSpacing: null
  });
  return {
    tableId: "table-0", tableRange: { from: 0, to: 20 }, rows: [row(0), row(1)],
    columns: [{ id: "column-0", columnIndex: 0, width: null }, { id: "column-1", columnIndex: 1, width: null }],
    preferredWidth: null, layoutMode: null, alignment: null, tableIndent: null, defaultCellMargins: null,
    cellSpacing: null, borders: null, semanticCells: cells, diagnostics: [],
    style: { backgroundColor: null, borderColor: "#000000", borderWidth: 1 }
  };
}

/**
 * Lays out a table whose vertical cells report 300px of logical content.
 *
 * @param cells - Semantic cells in source order.
 * @param requests - Receives every measured content rectangle by cell id.
 * @returns Table geometry.
 */
function layout(cells: readonly QuireTableSourceCell[], requests: [string, number, number][] = []) {
  const input: QuireTableLayoutInput = {
    tableId: "table-0", tableRange: { from: 0, to: 20 }, source: source(cells),
    constraints: { rect: { x: 10, y: 20, width: 300, height: 0 }, defaultRowHeight: 28, defaultCellPadding: 4, defaultBorderWidth: 1 },
    measureContent: (measured, rect) => {
      requests.push([measured.id, rect.width, rect.height]);
      return { height: measured.writingMode === undefined ? 12 : 30 };
    },
    measureVerticalRowContribution: () => ({ height: 14 })
  };
  return layoutQuireTableGeometry(input);
}

describe("vertical table cells", () => {
  it("keeps the row as high as an empty first paragraph would make it", () => {
    const vertical = { ...cell(0, 0), writingMode: "vertical-rl" as const };
    const horizontal = layout([cell(0, 0), cell(0, 1), cell(1, 0), cell(1, 1)]);
    const geometry = layout([vertical, cell(0, 1), cell(1, 0), cell(1, 1)]);
    expect(geometry.rows.map((row) => row.rect.height)).toEqual([28, 28]);
    expect(geometry.rows).toEqual(horizontal.rows);
  });

  it("lays vertical content out along the final content height", () => {
    const requests: [string, number, number][] = [];
    const geometry = layout([{ ...cell(0, 0, 2), writingMode: "vertical-rl" }, cell(0, 1), cell(1, 1)], requests);
    const vertical = geometry.cells[0]!;
    expect(vertical.writingMode).toBe("vertical-rl");
    // The line length is the merged height minus the vertical insets.
    expect(vertical.rect.height).toBe(56);
    expect(vertical.contentRect.height).toBe(46);
    expect(vertical.contentLayoutRect).toEqual({
      x: vertical.contentRect.x, y: vertical.contentRect.y,
      width: vertical.contentRect.height, height: vertical.contentRect.width
    });
    expect(requests.filter(([id]) => id === vertical.semanticCellId))
      .toEqual([[vertical.semanticCellId, vertical.contentRect.height, vertical.contentRect.width]]);
  });

  it("aligns along the column extent inside the logical frame", () => {
    const geometry = layout([{ ...cell(0, 0, 2), writingMode: "sideways-rl", verticalAlign: "center" }, cell(0, 1), cell(1, 1)]);
    const vertical = geometry.cells[0]!;
    const freeSpace = vertical.contentRect.width - 30;
    expect(vertical.contentLayoutRect?.y).toBeCloseTo(vertical.contentRect.y + freeSpace / 2);
    expect(vertical.contentLayoutRect?.width).toBe(vertical.contentRect.height);
  });
});
