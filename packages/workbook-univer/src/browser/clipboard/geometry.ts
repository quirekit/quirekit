import { visibleWorkbookRowRanges, workbookColumns, workbookFilterHidesRows, workbookOutlineHides, workbookRangeSize, workbookRows,
  type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import type { GridClipboardDestination } from "./types";

/** @param matrix - Clipboard rows before transposition. @param width - Width before transposition. @param transpose - Swap axes.
 * @returns A full rectangular matrix, padding missing fields with empty cells. */
export function arrangeClipboardMatrix<Value>(matrix: readonly (readonly Value[])[], width: number, transpose: boolean): (Value | null)[][] {
  const height = matrix.length;
  return Array.from({ length: transpose ? width : height }, (_, row) =>
    Array.from({ length: transpose ? height : width }, (_, column) =>
      matrix[transpose ? column : row]?.[transpose ? row : column] ?? null));
}

/** @param workbook - Visible row authority. @param range - Selected target before placement. @param height - Matrix rows.
 * @param width - Matrix columns. @param visibleOnly - Place in visible rows, skipping physical gaps.
 * @param filter - Current view's filter mask.
 * @returns Target and its real row coordinates. */
export function placeClipboardMatrix(workbook: WorkbookSession, range: WorkbookRange, height: number, width: number,
  visibleOnly: boolean, filter = workbook.filteredRows(range.sheetId)): GridClipboardDestination {
  const { sheetId, startRow, startColumn } = range;
  const endColumn = startColumn + width - 1;
  if (endColumn >= workbookColumns || !visibleOnly && startRow + height > workbookRows) throw new Error("粘贴区域超出工作表范围。");
  if (!visibleOnly) {
    const target = { sheetId, startRow, endRow: startRow + height - 1, startColumn, endColumn };
    if (workbookFilterHidesRows(target, filter)) throw new Error("粘贴区域包含筛选隐藏的行，请选择连续可见的区域或仅粘贴到可见行。");
    return { range: target, rows: Array.from({ length: height }, (_, index) => startRow + index) };
  }
  const anchored = workbookRangeSize(range) === 1;
  if (!anchored && endColumn > range.endColumn) throw new Error("目标选区的列数不足。");
  const available = { ...range, endColumn, endRow: anchored ? workbookRows - 1 : range.endRow };
  const outline = workbook.worksheetOutline(sheetId)?.row;
  const rows: number[] = [];
  // Filters give contiguous candidate intervals. Check saved dimensions and outline folds only for the rows needed for the edit.
  for (const interval of visibleWorkbookRowRanges(available, filter)) {
    for (let row = interval.startRow; row <= interval.endRow && rows.length < height; row++) {
      if (!workbookOutlineHides(outline, row) && !workbook.readAxisDimension(sheetId, "row", row).hidden) rows.push(row);
    }
    if (rows.length === height) break;
  }
  if (rows.length !== height) throw new Error("目标选区的可见行不足，无法放下复制的内容。");
  return { range: { sheetId, startRow: rows[0]!, endRow: rows.at(-1)!, startColumn, endColumn }, rows };
}
