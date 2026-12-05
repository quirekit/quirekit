import type { FUniver } from "@univerjs/core/facade";
import { workbookFixedPictureAnchor, type WorkbookAddress, type WorkbookDrawingAnchor } from "@quirekit/workbook";
import { extendGridTo, revealGridCell } from "../../selection";
import type { UniverGridWorkbook, WorkbookGridObject } from "../../types";
import { drawingAnchor } from "./geometry";

/** @param workbook - Native grid projection. @param cell - Origin visible to the user.
 * @param width - Raster width in CSS pixels. @param height - Raster height in CSS pixels.
 * @param resizeWithCells - Whether both corners should follow the cell dimensions.
 * @returns Initial frame preserving raster proportions inside the current sheet. */
export function placeGridPicture(workbook: UniverGridWorkbook, cell: WorkbookAddress, width: number, height: number,
  resizeWithCells = true): WorkbookDrawingAnchor {
  const sheet = workbook.getActiveSheet();
  const skeleton = sheet.getSkeleton();
  if (sheet.getSheetId() !== cell.sheetId || !skeleton) throw new Error("当前工作表的位置已变化，请重新选择图片。");
  const origin = skeleton.getNoMergeCellWithCoordByIndex(cell.row, cell.column, false);
  const scale = Math.min(1, 360 / width, 240 / height,
    ((skeleton.columnWidthAccumulation.at(-1) ?? 0) - origin.startX) / width,
    ((skeleton.rowHeightAccumulation.at(-1) ?? 0) - origin.startY) / height);
  if (!(scale > 0)) throw new Error("该位置没有足够空间放置浮动图片。");
  const bounds = { x: origin.startX, y: origin.startY, width: width * scale, height: height * scale };
  const anchor = drawingAnchor(skeleton, bounds);
  // Fixed pictures carry the measured pixel frame through layout changes.
  return resizeWithCells ? anchor : workbookFixedPictureAnchor(anchor, bounds);
}

/** @param workbook - Native projection. @param drawings - Current worksheet drawing geometry. */
export function fitGridDrawings(workbook: UniverGridWorkbook, drawings: readonly WorkbookGridObject[]): void {
  for (const { anchor: { sheetId, to } } of drawings) {
    const sheet = workbook.getSheetBySheetId(sheetId);
    if (sheet) extendGridTo(sheet, to.row, to.column);
  }
}

/** @param api - Native grid command service. @param workbook - Native projection.
 * @param anchor - Drawing to reveal in the current grid. */
export function revealGridDrawing(api: FUniver, workbook: UniverGridWorkbook, anchor: WorkbookDrawingAnchor): void {
  const sheet = workbook.getSheetBySheetId(anchor.sheetId);
  if (!sheet) return;
  if (workbook.getActiveSheet().getSheetId() !== anchor.sheetId) workbook.setActiveSheet(sheet);
  revealGridCell(api, workbook.getId(), sheet, anchor.from.row, anchor.from.column);
}
