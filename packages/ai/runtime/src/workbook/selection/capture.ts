import { validateWorkbookRange, workbookRangeSize, workbookRows, workbookTransactionCellLimit } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { QuireAiWorkbookPort } from "../types";
import type { CapturedWorkbookView, QuireAiWorkbookViewSelection } from "./types";

/** @param workbook - Visibility authority. @param selection - Host-provided view at request start.
 * @returns A frozen mapping without materializing the cells or registering its physical enclosure. */
export function captureWorkbookView(workbook: QuireAiWorkbookPort, selection: QuireAiWorkbookViewSelection): CapturedWorkbookView {
  const displayRange = Object.freeze({ ...selection.displayRange });
  validateWorkbookRange(displayRange);
  const { sheetId, startRow, endRow, startColumn, endColumn } = displayRange;
  const ref = `v${uuidv4()}`;
  /** @returns Whether the host still has this exact view. */
  const isCurrent = () => selection.isCurrent();
  if (workbookRangeSize(displayRange) > workbookTransactionCellLimit || !selection.rows.length) {
    return { ref, displayRange, isCurrent, rows: [], columns: [], enclosure: null };
  }
  const rows = Object.freeze([...selection.rows]);
  if (rows.length > endRow - startRow + 1 || new Set(rows).size !== rows.length
    || rows.some(row => !Number.isInteger(row) || row < 0 || row >= workbookRows)) {
    throw new QuireDocumentSdkError("invalid-input", "Select distinct worksheet records within one sorted region.");
  }

  // The host supplies the private permutation. Native dimensions still decide which columns can be filled.
  const columns: number[] = [];
  for (let column = startColumn; column <= endColumn; column++) {
    if (!workbook.isCellHidden?.({ sheetId, row: rows[0]!, column })) columns.push(column);
  }
  Object.freeze(columns);
  if (!columns.length || rows.some(row => workbook.isCellHidden?.({ sheetId, row, column: columns[0]! }))) {
    return { ref, displayRange, isCurrent, rows: [], columns: [], enclosure: null };
  }
  let first = rows[0]!, last = first;
  for (const row of rows) { first = Math.min(first, row); last = Math.max(last, row); }
  const enclosure = Object.freeze({ sheetId, startRow: first, endRow: last, startColumn: columns[0]!, endColumn: columns.at(-1)! });
  return { ref, displayRange, rows, columns, isCurrent, enclosure };
}

/** @param view - Original host view, independent of later cursor moves. */
export function requireCurrentView(view: CapturedWorkbookView | undefined): void {
  if (view && !view.isCurrent()) throw new QuireDocumentSdkError("stale-view",
    "The private sort or filter changed. Start a new request with the current selection.");
}
