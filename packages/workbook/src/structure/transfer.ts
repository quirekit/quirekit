import { workbookRangeContains } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";

/** @param range - Reference before a cut. @param from - Source cells. @param to - Equal-sized destination.
 * @returns The translated reference only when the entire rectangle moves as a unit. */
export function mapWorkbookTransferredRange(range: WorkbookRange, from: WorkbookRange, to: WorkbookRange): WorkbookRange {
  if (!workbookRangeContains(from, range)) return range;
  const rows = to.startRow - from.startRow;
  const columns = to.startColumn - from.startColumn;
  return { sheetId: to.sheetId, startRow: range.startRow + rows, endRow: range.endRow + rows,
    startColumn: range.startColumn + columns, endColumn: range.endColumn + columns };
}

/** @param address - Original cell. @param from - Source cells. @param to - Equal-sized destination.
 * @returns The same cell at its new location, or the original address outside the cut. */
export function mapWorkbookTransferredAddress(address: WorkbookAddress, from: WorkbookRange, to: WorkbookRange): WorkbookAddress {
  const { sheetId, row, column } = address;
  if (sheetId !== from.sheetId || row < from.startRow || row > from.endRow || column < from.startColumn || column > from.endColumn) {
    return address;
  }
  return { sheetId: to.sheetId, row: row - from.startRow + to.startRow, column: column - from.startColumn + to.startColumn };
}
