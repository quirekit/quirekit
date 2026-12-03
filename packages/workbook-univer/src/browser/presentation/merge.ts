import type { FUniver } from "@univerjs/core/facade";
import { AddWorksheetMergeMutation, RemoveWorksheetMergeMutation } from "@univerjs/sheets";
import type { WorkbookMergeChange } from "@quirekit/workbook";
import { extendGridTo } from "../selection";
import type { UniverGridWorkbook } from "../types";

/** @param api - Native grid command service. @param workbook - Mounted projection.
 * @param changes - Workbook geometry patch. @param phase - Which part to apply around the cell-value patch.
 * @returns Whether the projection applied every requested merge mutation. */
export function replayGridMerges(api: FUniver, workbook: UniverGridWorkbook, changes: readonly WorkbookMergeChange[], phase: "removed" | "added"): boolean {
  const command = phase === "removed" ? RemoveWorksheetMergeMutation : AddWorksheetMergeMutation;
  for (const change of changes) {
    if (!change[phase].length) continue;
    const sheet = workbook.getSheetBySheetId(change.sheetId);
    if (!sheet) return false;
    const ranges = change[phase].map(({ startRow, startColumn, endRow, endColumn }) => ({ startRow, startColumn, endRow, endColumn }));
    if (phase === "added") {
      let row = 0, column = 0;
      for (const range of ranges) { row = Math.max(row, range.endRow); column = Math.max(column, range.endColumn); }
      extendGridTo(sheet, row, column);
    }
    if (!api.syncExecuteCommand(command.id, { unitId: workbook.getId(), subUnitId: change.sheetId, ranges })) return false;
  }
  return true;
}
