import { workbookColumns, workbookRows } from "@quirekit/workbook";
import type { FUniver } from "@univerjs/core/facade";
import { RANGE_TYPE } from "@univerjs/core";
import { SetSelectionsOperation, type ISetSelectionsOperationParams } from "@univerjs/sheets";
import { SHEET_VIEWPORT_KEY } from "@univerjs/preset-sheets-core";
import { scrollGridToAnchor } from "./presentation/viewport/scroll";
import { isGridActiveArea } from "./selection/areas";
import type { UniverGridWorksheet, WorkbookGridSelection } from "./types";

/** @param sheet - Current native sheet. @returns Active range and its primary cell in workbook coordinates. */
export function readGridSelection(sheet: UniverGridWorksheet): WorkbookGridSelection {
  const selected = sheet.getSelection();
  const list = selected?.getActiveRangeList();
  const active = selected?.getActiveRange()?.getRange() ?? list?.[0]?.getRange();
  const focus = selected?.getCurrentCell();
  const sheetId = sheet.getSheetId();
  const range = { sheetId, startRow: active?.startRow ?? 0, startColumn: active?.startColumn ?? 0,
    endRow: active?.endRow ?? 0, endColumn: active?.endColumn ?? 0 };
  const cell = { sheetId, row: focus?.startRow ?? range.startRow, column: focus?.startColumn ?? range.startColumn };
  if (list && list.length > 1) {
    // The workbench exposes the active area first, including after restoring disjoint search results.
    const ranges = [range];
    for (const item of list) {
      const { startRow, startColumn, endRow, endColumn } = item.getRange();
      const area = { sheetId, startRow, startColumn, endRow, endColumn };
      if (!isGridActiveArea({ range }, area)) ranges.push(area);
    }
    return { range, cell, ...(ranges.length > 1 && { ranges }) };
  }
  const axis = active?.rangeType === RANGE_TYPE.ROW ? "row" : active?.rangeType === RANGE_TYPE.COLUMN ? "column" : undefined;
  return { range, cell, ...(axis && { axis }) };
}

/** @param api - Upstream selection command service. @param workbookId - Native workbook.
 * @param sheet - Active worksheet projection. @param selection - Logical selection within that worksheet. */
export function replayGridSelection(api: FUniver, workbookId: string, sheet: UniverGridWorksheet, { range, cell, axis, ranges }: WorkbookGridSelection): void {
  const primary = sheet.getSheet().getCellInfoInMergeData(cell.row, cell.column);
  const { startRow, startColumn, endRow, endColumn } = range.startRow === range.endRow && range.startColumn === range.endColumn
    ? primary : range;
  // Native edit permission and keyboard input resolve the primary cell from the last selection.
  const secondary = ranges?.filter(area => !isGridActiveArea({ range }, area)) ?? [];
  api.syncExecuteCommand<ISetSelectionsOperationParams>(SetSelectionsOperation.id, {
    unitId: workbookId, subUnitId: range.sheetId, reveal: false,
    selections: [...secondary.map(area => ({ range: { ...area, rangeType: RANGE_TYPE.NORMAL }, primary: null })), {
      range: { startRow, startColumn, endRow, endColumn, rangeType: axis === "row" ? RANGE_TYPE.ROW : axis === "column" ? RANGE_TYPE.COLUMN : RANGE_TYPE.NORMAL },
      primary
    }]
  });
}

/** @param sheet - Current native sheet. @param row - Last required row. @param column - Last required column. */
export function extendGridTo(sheet: UniverGridWorksheet, row: number, column: number): void {
  if (row >= sheet.getMaxRows()) sheet.setRowCount(Math.min(workbookRows, row + 100));
  if (column >= sheet.getMaxColumns()) sheet.setColumnCount(Math.min(workbookColumns, column + 20));
}

/** @param api - Native worksheet command service. @param unitId - Mounted workbook identifier.
 * @param sheet - Current native sheet. @param row - Row to reveal. @param column - Column to reveal. */
export function revealGridCell(api: FUniver, unitId: string, sheet: UniverGridWorksheet, row: number, column: number): void {
  const { ySplit: rows, xSplit: columns } = sheet.getSheet().getFreeze();
  const fixedRow = row < rows, fixedColumn = column < columns;
  // Header and inactive panes can still report ranges. Only the cell's own content pane can make it visible.
  const pane = fixedRow ? fixedColumn ? SHEET_VIEWPORT_KEY.VIEW_MAIN_LEFT_TOP : SHEET_VIEWPORT_KEY.VIEW_MAIN_TOP
    : fixedColumn ? SHEET_VIEWPORT_KEY.VIEW_MAIN_LEFT : SHEET_VIEWPORT_KEY.VIEW_MAIN;
  const visible = sheet.getVisibleRangesOfAllViewports()?.get(pane);
  const rowVisible = visible && row >= visible.startRow && row <= visible.endRow;
  const columnVisible = visible && column >= visible.startColumn && column <= visible.endColumn;
  if (rowVisible && columnVisible) return;
  const body = sheet.getVisibleRange();
  scrollGridToAnchor(api, unitId, sheet, {
    row: fixedRow || rowVisible ? body?.startRow ?? rows : row,
    column: fixedColumn || columnVisible ? body?.startColumn ?? columns : column
  });
}
