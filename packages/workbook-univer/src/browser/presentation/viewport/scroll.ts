import type { FUniver } from "@univerjs/core/facade";
import { SetScrollOperation } from "@univerjs/preset-sheets-core";
import type { UniverGridWorksheet } from "../../types";
import type { GridScrollAnchor } from "./types";

/** @param sheet - Active worksheet and its installed layout.
 * @returns The scrolling origin and exact clipping before the axes are resized or hidden. */
export function readGridScrollAnchor(sheet: UniverGridWorksheet): GridScrollAnchor | undefined {
  const skeleton = sheet.getSkeleton();
  if (!skeleton) return;
  const { sheetViewStartRow, sheetViewStartColumn, offsetX, offsetY } = sheet.getScrollState();
  const { startX, startY } = skeleton.getCellWithCoordByIndex(sheetViewStartRow, sheetViewStartColumn, false);
  const { ySplit, xSplit } = sheet.getSheet().getFreeze();
  // Native scroll state omits the frozen prefix. Add it to find the cell actually clipped by the scrolling pane.
  const x = startX + offsetX, y = startY + offsetY;
  const anchor = skeleton.getOffsetRelativeToRowCol(x + (skeleton.columnWidthAccumulation[xSplit - 1] ?? 0),
    y + (skeleton.rowHeightAccumulation[ySplit - 1] ?? 0));
  // At the pane origin, hidden entries share an offset with the next cell. Revealing them must not scroll them out again.
  return { ...anchor, ...(x === 0 && { column: xSplit, columnOffset: 0 }), ...(y === 0 && { row: ySplit, rowOffset: 0 }) };
}

/** @param api - Native grid command service. @param unitId - Mounted workbook identity.
 * @param sheet - Active sheet whose skeleton owns visible dimensions.
 * @param anchor - Logical origin and optional in-cell clipping of the scrolling pane. */
export function scrollGridToAnchor(api: FUniver, unitId: string, sheet: UniverGridWorksheet, anchor: GridScrollAnchor): void {
  const skeleton = sheet.getSkeleton();
  const { ySplit, xSplit } = sheet.getSheet().getFreeze();
  const { row, column, rowOffset = 0, columnOffset = 0 } = anchor;
  const targetRow = Math.max(ySplit, row), targetColumn = Math.max(xSplit, column);
  const rows = skeleton?.rowHeightAccumulation, columns = skeleton?.columnWidthAccumulation;
  if (!rows || !columns || targetRow >= rows.length || targetColumn >= columns.length) {
    sheet.scrollToCell(targetRow, targetColumn);
    return;
  }

  // Scroll offsets exclude the visible fixed prefix in sheet-space pixels. Subtracting row counts drifts across hidden or resized axes.
  api.syncExecuteCommand(SetScrollOperation.id, {
    unitId, sheetId: sheet.getSheetId(), sheetViewStartRow: 0, sheetViewStartColumn: 0,
    offsetY: gridAxisScrollOffset(rows, targetRow, ySplit, rowOffset),
    offsetX: gridAxisScrollOffset(columns, targetColumn, xSplit, columnOffset)
  });
}

/** @param ends - Cumulative axis sizes in unscaled worksheet pixels. @param target - First visible scrolling position.
 * @param frozen - Number of fixed positions before the pane. @param offset - Clipping captured before the resize.
 * @returns Scroll distance excluding the fixed prefix, with the anchor still inside the resized cell. */
function gridAxisScrollOffset(ends: readonly number[], target: number, frozen: number, offset: number): number {
  const start = ends[target - 1] ?? 0;
  const size = ends[target]! - start;
  const clipped = offset < size ? Math.max(0, offset) : Math.max(0, size - 1);
  return start + clipped - (ends[frozen - 1] ?? 0);
}
