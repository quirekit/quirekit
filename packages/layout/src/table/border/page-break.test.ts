import { describe, expect, it } from "vitest";
import { resolveQuireTableBorderSegments } from "./conflict/resolve";
import type {
  QuireTableBorder,
  QuireTableBorders,
  QuireTableCellGeometry,
  QuireTableGeometrySnapshot
} from "../types";

const outer: QuireTableBorder = { style: "double", width: 1, color: "0000ff", spacing: 0 };
const inner: QuireTableBorder = { style: "single", width: 1, color: "000000", spacing: 0 };
const red: QuireTableBorder = { style: "single", width: 4, color: "ff0000", spacing: 0 };
const green: QuireTableBorder = { style: "single", width: 4, color: "00aa00", spacing: 0 };
const table: QuireTableBorders = { top: outer, right: outer, bottom: outer, left: outer, insideH: inner, insideV: inner };

// Word (16.x, measured by exporting a probe to PDF) closes and opens a table broken between pages with its outer
// border; a cell's own border on that edge wins, and the rows on the other page take no part.
describe("table borders where a table breaks between pages, as Word draws them", () => {
  it("closes and opens the fragments with the outer border, even when insideH is none", () => {
    const borders = { ...table, insideH: null };
    expect(colorsAt(fragment([10, 11], borders), 0)).toEqual(["0000ff"]);
    expect(colorsAt(fragment([10, 11], borders), 40)).toEqual(["0000ff"]);
  });

  it("lets a cell's own bottom border win at the break, and does not carry it to the next page", () => {
    expect(colorsAt(fragment([10, 11], table, { 11: { bottom: red } }), 40)).toEqual(["ff0000"]);
    expect(colorsAt(fragment([12, 13], table), 0)).toEqual(["0000ff"]);
  });

  it("lets a cell's own top border win on the next page, and does not pull it back to the break", () => {
    expect(colorsAt(fragment([10, 11], table), 40)).toEqual(["0000ff"]);
    expect(colorsAt(fragment([12, 13], table, { 12: { top: green } }), 0)).toEqual(["00aa00"]);
  });
});

/**
 * Creates a page-local fragment of a one-column table showing two rows from y = 0, as page projection leaves it.
 *
 * @param rows - Source row indexes shown.
 * @param borders - Table borders.
 * @param cellBorders - Direct cell borders by source row.
 * @returns Page-local table snapshot.
 */
function fragment(
  rows: readonly number[],
  borders: QuireTableBorders,
  cellBorders: Readonly<Record<number, Partial<QuireTableBorders>>> = {}
): QuireTableGeometrySnapshot {
  const cells = rows.map((rowIndex, order): QuireTableCellGeometry => {
    const rect = { x: 0, y: order * 20, width: 100, height: 20 };
    const own = cellBorders[rowIndex];
    return {
      id: `cell-${rowIndex}`,
      semanticCellId: `cell-${rowIndex}`,
      originExplicitCellId: `cell-${rowIndex}`,
      explicitCellIds: [`cell-${rowIndex}`],
      originCellPos: rowIndex * 10,
      range: { from: rowIndex * 10, to: rowIndex * 10 + 5 },
      shading: null,
      borders: own === undefined
        ? null
        : { top: null, right: null, bottom: null, left: null, insideH: null, insideV: null, ...own },
      cellMargins: null,
      gridRect: { startRow: rowIndex, rowSpan: 1, startColumn: 0, columnSpan: 1 },
      rect,
      contentRect: rect
    };
  });
  return {
    tableId: "table",
    geometryId: "table#p1",
    tableRange: { from: 0, to: 200 },
    style: { backgroundColor: null, borderColor: "#000000", borderWidth: 1 },
    borders,
    rect: { x: 0, y: 0, width: 100, height: rows.length * 20 },
    tracks: [{ id: "col-0", columnIndex: 0, x: 0, width: 100 }],
    rows: rows.map((rowIndex, order) => ({
      id: `row-${rowIndex}`,
      sourceRowId: `row:${rowIndex}`,
      rowIndex,
      isHeader: false,
      cantSplit: false,
      range: { from: rowIndex * 10, to: rowIndex * 10 + 8 },
      rect: { x: 0, y: order * 20, width: 100, height: 20 }
    })),
    cells
  };
}

/**
 * @param snapshot - Table fragment.
 * @param y - Horizontal grid line.
 * @returns Colors of the segments resolved on that line.
 */
function colorsAt(snapshot: QuireTableGeometrySnapshot, y: number): string[] {
  return resolveQuireTableBorderSegments({ snapshot })
    .filter(segment => segment.line.from.y === y && segment.line.to.y === y)
    .map(segment => segment.border.color ?? "auto");
}
