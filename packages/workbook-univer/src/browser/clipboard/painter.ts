import { visibleWorkbookRowRanges, workbookColumns, workbookRangeSize, workbookRows, workbookTransactionCellLimit,
  type WorkbookCellAppearance, type WorkbookCommandCall, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { clipboardCellFormat, createClipboardPalette, planClipboardFormats } from "./format";
import type { GridClipboardFormats } from "./types";

/** @param range - Physical worksheet rectangle. @param filter - Rows excluded by the active filter view.
 * @returns Visible row coordinates in selection order, bounded before a style matrix is built. */
function painterRows(range: WorkbookRange, filter: readonly number[]): number[] {
  if (range.endRow >= workbookRows || range.endColumn >= workbookColumns) throw new Error("格式刷目标超出工作表范围。");
  if (workbookRangeSize(range) > workbookTransactionCellLimit) throw new Error("请选择较小的区域使用格式刷。");
  return visibleWorkbookRowRanges(range, filter).flatMap(({ startRow, endRow }) =>
    Array.from({ length: endRow - startRow + 1 }, (_, index) => startRow + index));
}

/** @param workbook - Source workbook. @param source - Selected template cells.
 * @param normal - Default canvas font. @param filter - Rows excluded by the active filter view.
 * @returns Resolved ordinary styles captured without reading the system clipboard. */
export function captureGridFormatPainter(workbook: WorkbookSession, source: WorkbookRange, normal?: WorkbookCellAppearance,
  filter = workbook.filteredRows(source.sheetId)): GridClipboardFormats {
  const rows = painterRows(source, filter);
  if (!rows.length) throw new Error("请选择至少一行可见单元格作为格式来源。");
  const palette = createClipboardPalette();
  const width = source.endColumn - source.startColumn + 1;
  const indexes = rows.map(row => Array.from({ length: width }, (_, offset) => palette.add(clipboardCellFormat(
    workbook.readFormat({ sheetId: source.sheetId, row, column: source.startColumn + offset }), normal
  ))));
  return { styles: palette.styles, indexes };
}

/** @param workbook - Destination authority. @param source - Formats captured when arming the painter.
 * @param selection - Completed cell selection. @param normal - Default canvas font. @param filter - Rows excluded by the active filter view.
 * @returns A style-only workbook edit, or undefined when the target already has those styles. */
export function planGridFormatPainter(workbook: WorkbookSession, source: GridClipboardFormats, selection: WorkbookRange,
  normal?: WorkbookCellAppearance, filter = workbook.filteredRows(selection.sheetId)): WorkbookCommandCall | undefined {
  const height = source.indexes.length, width = source.indexes[0]!.length;
  const range = workbookRangeSize(selection) === 1
    ? { ...selection, endRow: selection.startRow + height - 1, endColumn: selection.startColumn + width - 1 }
    : selection;
  const rows = painterRows(range, filter);
  const indexes = rows.map((_, index) => Array.from({ length: range.endColumn - range.startColumn + 1 }, (__, column) =>
    source.indexes[index % height]![column % width]!));
  const formats = planClipboardFormats(source, indexes, { range, rows }, workbook, false, normal);
  if (formats) return { name: "pasteCells", target: range, params: { formats, rowOffsets: rows.map(row => row - range.startRow) } };
}
