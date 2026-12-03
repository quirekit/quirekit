import { WorkbookError } from "../model/error";
import { validateWorkbookAddress, workbookColumns, workbookRows, workbookTransactionCellLimit } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";

/** @param anchor - Current worksheet address. @param occupied - Sparse lookup of authored inputs.
 * @returns One data island's bounding rectangle, within the workbook edit budget. */
export function detectWorkbookDataRegion(anchor: WorkbookAddress, occupied: (row: number, column: number) => boolean): WorkbookRange {
  validateWorkbookAddress(anchor);
  const { sheetId, row, column } = anchor;
  let startRow = row, endRow = row, startColumn = column, endColumn = column;
  const queue = [row * workbookColumns + column];
  const seen = new Set(queue);
  if (occupied(row, column)) for (let cursor = 0; cursor < queue.length; cursor++) {
    const key = queue[cursor]!;
    const r = Math.floor(key / workbookColumns), c = key % workbookColumns;
    startRow = Math.min(startRow, r);
    endRow = Math.max(endRow, r);
    startColumn = Math.min(startColumn, c);
    endColumn = Math.max(endColumn, c);
    if ((endRow - startRow + 1) * (endColumn - startColumn + 1) > workbookTransactionCellLimit) {
      throw new WorkbookError("resource-limit", "Select a smaller rectangle to work with this data region.");
    }
    // Neighbour checks consume sparse cell inputs and visit each surrounding position at most once.
    for (let nextRow = Math.max(0, r - 1); nextRow <= Math.min(workbookRows - 1, r + 1); nextRow++) {
      for (let nextColumn = Math.max(0, c - 1); nextColumn <= Math.min(workbookColumns - 1, c + 1); nextColumn++) {
        const next = nextRow * workbookColumns + nextColumn;
        if (seen.has(next)) continue;
        seen.add(next);
        if (occupied(nextRow, nextColumn)) queue.push(next);
      }
    }
  }
  return { sheetId, startRow, endRow, startColumn, endColumn };
}
