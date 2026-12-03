import { workbookRangeContains } from "@quirekit/workbook";
import type { WorkbookGridSelection } from "../types";
import type { WorkbookGridContextHit } from "./types";

/**
 * @param hit - Worksheet geometry resolved by the native grid.
 * @param previous - Selection before the right click could move it.
 * @param rows - Rows actually represented by the canvas.
 * @param columns - Columns actually represented by the canvas.
 * @returns The previous range when the hit respects its boundaries, or one newly selected cell or axis.
 */
export function gridContextSelection(hit: WorkbookGridContextHit, previous: WorkbookGridSelection, rows: number, columns: number): WorkbookGridSelection {
  const { range, cell, axis } = previous;
  const { sheetId } = hit;
  if (hit.kind === "row") {
    if (range.sheetId === sheetId && axis === "row" && hit.row >= range.startRow && hit.row <= range.endRow) return previous;
    return { axis: "row", cell: { sheetId, row: hit.row, column: cell.column },
      range: { sheetId, startRow: hit.row, endRow: hit.row, startColumn: 0, endColumn: columns - 1 } };
  }
  if (hit.kind === "column") {
    if (range.sheetId === sheetId && axis === "column" && hit.column >= range.startColumn && hit.column <= range.endColumn) return previous;
    return { axis: "column", cell: { sheetId, row: cell.row, column: hit.column },
      range: { sheetId, startRow: 0, endRow: rows - 1, startColumn: hit.column, endColumn: hit.column } };
  }
  const { row, column } = hit;
  const clicked = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
  if (workbookRangeContains(range, clicked) || previous.ranges?.some(area => workbookRangeContains(area, clicked))) {
    return previous;
  }
  return { cell: { sheetId, row, column }, range: clicked };
}
