import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookColumns, workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import type { WorkbookFormulaSpill } from "./types";

/** @param range - Dynamic array output rectangle. @returns Address of its authored formula. */
export function workbookSpillAnchor(range: WorkbookRange): WorkbookAddress {
  return { sheetId: range.sheetId, row: range.startRow, column: range.startColumn };
}

/** @param spill - Output in row-major order. @param address - Cell within its rectangle. @returns Offset including the source cell. */
export function workbookSpillOffset(spill: WorkbookFormulaSpill, address: WorkbookAddress): number {
  const { startRow, startColumn, endColumn } = spill.range;
  return (address.row - startRow) * (endColumn - startColumn + 1) + address.column - startColumn;
}

/**
 * @param entries - Output rectangles to validate and index.
 * @returns Sparse lookup shared by cell reads and guards, and the number of derived cells.
 */
export function indexWorkbookFormulaSpills(entries: readonly WorkbookFormulaSpill[]) {
  const sheets = new Map<string, Map<number, WorkbookFormulaSpill>>();
  let count = 0;
  let derived = 0;
  for (const spill of entries) {
    const range = spill.range;
    validateWorkbookRange(range);
    const size = workbookRangeSize(range);
    if (!Array.isArray(spill.values) || spill.values.length !== size - 1) {
      throw new WorkbookError("invalid-input", "The dynamic array results do not match their range.");
    }
    count += size;
    derived += size - 1;
    if (count > workbookTransactionCellLimit) {
      throw new WorkbookError("resource-limit", `A workbook can retain at most ${workbookTransactionCellLimit} cells of dynamic array results.`);
    }
    const cells = sheets.get(range.sheetId) ?? new Map<number, WorkbookFormulaSpill>();
    sheets.set(range.sheetId, cells);
    for (let row = range.startRow; row <= range.endRow; row++) {
      for (let column = range.startColumn; column <= range.endColumn; column++) {
        const key = row * workbookColumns + column;
        if (cells.has(key)) throw new WorkbookError("invalid-input", "Dynamic array results overlap.");
        cells.set(key, spill);
      }
    }
  }
  return {
    entries,
    derived,
    /** @param address - Cell at the same revision. @returns Its result rectangle, if any. */
    at({ sheetId, row, column }: WorkbookAddress): WorkbookFormulaSpill | undefined {
      return sheets.get(sheetId)?.get(row * workbookColumns + column);
    }
  };
}
