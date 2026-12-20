import { workbookInputsInRange } from "../sparse-inputs";
import type { WorkbookCell, WorkbookRange } from "../types";
import type { StoredSheet } from "./types";

/** @param rows - One worksheet's authoritative rows.
 * @param visit - Reads one immutable input at a time. @param boundary - Receives control after a full batch.
 * @returns Completion of an ordered, bounded pass through both sparse and packed inputs. */
async function visitStoredBatches(rows: StoredSheet["rows"],
  visit: (row: number, column: number, input: WorkbookCell) => void, boundary: () => Promise<void>): Promise<void> {
  let count = 0;
  for (const [row, columns] of rows) for (const [column, input] of columns) {
    visit(row, column, input);
    if (++count === 16_384) {
      count = 0;
      await boundary();
    }
  }
}

/** @param sheet - Resolves the current committed storage for one worksheet.
 * @returns Read-only traversal and bounds for both packed and sparse rows. */
export function createInputVisits(sheet: (sheetId: string) => StoredSheet) {
  /** @param sheetId - Worksheet to locate within. @returns Bounds of its authored inputs, cached until an input changes. */
  function inputBounds(sheetId: string): WorkbookRange | null {
    const stored = sheet(sheetId);
    if (stored.bounds === undefined) stored.bounds = usedRange(sheetId, stored.rows);
    return stored.bounds && { ...stored.bounds };
  }

  return {
    inputBounds,
    /** @param range - Validated scope on one sheet. @returns Live authored inputs in the range. */
    inputsInRange(range: WorkbookRange) { return workbookInputsInRange(sheet(range.sheetId).rows, range); },
    /** @param sheetId - Worksheet to read. @param visit - Synchronous consumer of each populated coordinate. */
    visitInputs(sheetId: string, visit: (row: number, column: number, input: WorkbookCell) => void): void {
      for (const [row, columns] of sheet(sheetId).rows) for (const [column, input] of columns) visit(row, column, input);
    },
    /** @param sheetId - Opening worksheet. @param visit - Immutable input consumer. @param pause - Host scheduling boundary.
     * @returns Completion after all packed and sparse inputs have been visited. */
    visitInputsInBatches(sheetId: string, visit: (row: number, column: number, input: WorkbookCell) => void, pause: () => Promise<void>) {
      return visitStoredBatches(sheet(sheetId).rows, visit, pause);
    },
    /** @param sheetId - Worksheet with authored inputs. @returns Sparse filled-position lookup for a single query. */
    occupied(sheetId: string): (row: number, column: number) => boolean {
      const { rows } = sheet(sheetId);
      return (row, column) => rows.get(row)?.has(column) === true;
    }
  };
}

/**
 * @param sheetId - Worksheet identity.
 * @param rows - Sparse rows of authored cells.
 * @returns Used bounds or null for a blank sheet.
 */
function usedRange(sheetId: string, rows: StoredSheet["rows"]): WorkbookRange | null {
  if (rows.size === 0) return null;
  let startRow = Infinity;
  let startColumn = Infinity;
  let endRow = -1;
  let endColumn = -1;
  for (const [row, columns] of rows) {
    startRow = Math.min(startRow, row);
    endRow = Math.max(endRow, row);
    for (const column of columns.keys()) {
      startColumn = Math.min(startColumn, column);
      endColumn = Math.max(endColumn, column);
    }
  }
  return { sheetId, startRow, endRow, startColumn, endColumn };
}
