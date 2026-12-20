import { Check } from "typebox/value";
import { WorkbookError } from "../../model/error";
import { workbookTransactionCellLimit } from "../../model/range";
import { workbookCellFormatSchema } from "../../presentation/format";
import { checkWorkbookFormatAlignment } from "../formats";
import type { WorkbookCommandCall } from "../types";

/** @param sheetId - Worksheet containing the selected cells. @param rows - Selected physical rows in increasing order.
 * @param columns - Selected physical columns in increasing order. @param edit - Uniform input removal or format patch.
 * @returns A single sparse command whose authorization and undo cover exactly the listed cells. */
export function workbookSparseCellEdit(sheetId: string, rows: readonly number[], columns: readonly number[],
  edit: Pick<WorkbookCommandCall, "name" | "params">): WorkbookCommandCall {
  const { name, params } = edit;
  if (!rows.length || !columns.length || rows.length * columns.length > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "Select between 1 and 100,000 visible cells.");
  }
  const target = { sheetId, startRow: rows[0]!, endRow: rows.at(-1)!, startColumn: columns[0]!, endColumn: columns.at(-1)! };
  const positions = {
    rowOffsets: rows.map(row => row - target.startRow),
    columnOffsets: columns.map(column => column - target.startColumn)
  };
  // Use the normal sparse writer so the enclosing rectangle never becomes a permission or write request.
  if (name === "clearCells" && params && typeof params === "object" && !Array.isArray(params) && !Object.keys(params).length) {
    return { name: "pasteCells", target, params: { ...positions, cells: rows.map(() => columns.map(() => null)) } };
  }
  if (name === "setCellFormat" && Check(workbookCellFormatSchema, params)) {
    checkWorkbookFormatAlignment(params);
    return { name: "pasteCells", target, params: { ...positions, formats: {
      styles: [params], indexes: rows.map(() => columns.map(() => 0))
    } } };
  }
  throw new WorkbookError("invalid-input", "Choose a valid clear or formatting operation for the visible cells.");
}
