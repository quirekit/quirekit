import { BooleanNumber } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { SetZoomRatioOperation } from "@univerjs/preset-sheets-core";
import { SetFrozenMutation, ToggleGridlinesMutation } from "@univerjs/sheets";
import { workbookColumns, workbookRows, type WorkbookWorksheetViewChange } from "@quirekit/workbook";
import type { UniverGridWorkbook } from "../../types";
import { scrollGridToAnchor } from "../viewport/scroll";
import { frozenPanes } from "./geometry";

/** @param api - Mounted grid authority. @param workbook - Browser projection of the workbook.
 * @param changes - Committed view changes. @returns Whether the renderer accepted every requested update. */
export function applyWorkbookGridViews(api: FUniver, workbook: UniverGridWorkbook, changes: readonly WorkbookWorksheetViewChange[]): boolean {
  const unitId = workbook.getId();
  for (const { sheetId: subUnitId, before, after } of changes) {
    const sheet = workbook.getSheetBySheetId(subUnitId);
    if (!sheet) return false;
    const ids = { unitId, subUnitId };
    if (before.showGridlines !== after.showGridlines && !api.syncExecuteCommand(ToggleGridlinesMutation.id, {
      ...ids, showGridlines: after.showGridlines ? BooleanNumber.TRUE : BooleanNumber.FALSE
    })) return false;
    if (before.zoomPercent !== after.zoomPercent && !api.syncExecuteCommand(SetZoomRatioOperation.id, {
      ...ids, zoomRatio: after.zoomPercent / 100
    })) return false;
    if (before.freeze.rows === after.freeze.rows && before.freeze.columns === after.freeze.columns) continue;

    // Freeze counts identify physical leading rows and columns. Retain the logical scroll origin independently.
    const viewport = workbook.getActiveSheet().getSheetId() === subUnitId ? sheet.getVisibleRange() : null;
    const { rows, columns } = after.freeze;
    if (rows >= sheet.getMaxRows()) sheet.setRowCount(Math.min(workbookRows, rows + 100));
    if (columns >= sheet.getMaxColumns()) sheet.setColumnCount(Math.min(workbookColumns, columns + 20));
    if (!api.syncExecuteCommand(SetFrozenMutation.id, { ...ids, ...frozenPanes(after.freeze), resetScroll: false })) return false;
    if (viewport) scrollGridToAnchor(api, unitId, sheet, { row: viewport.startRow, column: viewport.startColumn });
  }
  return true;
}
