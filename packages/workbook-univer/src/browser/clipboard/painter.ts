import { workbookColumns, workbookRangeSize, workbookRows, workbookTransactionCellLimit,
  type WorkbookCellAppearance, type WorkbookCommandCall, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { clipboardCellFormat, createClipboardPalette, planClipboardFormats } from "./format";
import { placeClipboardMatrix } from "./placement/geometry";
import { clipboardOffsets, visibleClipboardAxis } from "./placement/visibility";
import type { GridClipboardFormats } from "./types";

/** @param workbook - Dimension and outline authority. @param range - Explicit selection for sampling or painting.
 * @param filter - Rows excluded by the active filter view.
 * @returns Visible axes bounded before sampling, including partial repetitions at a drag boundary. */
function painterSelection(workbook: WorkbookSession, range: WorkbookRange, filter: readonly number[]) {
  if (range.endRow >= workbookRows || range.endColumn >= workbookColumns) throw new Error("格式刷目标超出工作表范围。");
  if (workbookRangeSize(range) > workbookTransactionCellLimit) throw new Error("请选择较小的区域使用格式刷。");
  const rows = visibleClipboardAxis(workbook, range, "row", Infinity, filter);
  const columns = visibleClipboardAxis(workbook, range, "column");
  return { range, rows, columns };
}

/** @param workbook - Source workbook. @param source - Selected template cells.
 * @param normal - Default canvas font. @param filter - Rows excluded by the active filter view.
 * @returns Resolved ordinary styles captured without reading the system clipboard. */
export function captureGridFormatPainter(workbook: WorkbookSession, source: WorkbookRange, normal?: WorkbookCellAppearance,
  filter = workbook.filteredRows(source.sheetId)): GridClipboardFormats {
  const { rows, columns } = painterSelection(workbook, source, filter);
  if (!rows.length || !columns.length) throw new Error("请选择可见单元格作为格式来源。");
  const palette = createClipboardPalette();
  const indexes = rows.map(row => columns.map(column => palette.add(clipboardCellFormat(
    workbook.readFormat({ sheetId: source.sheetId, row, column }), normal
  ))));
  return { styles: palette.styles, indexes };
}

/** @param workbook - Destination authority. @param source - Formats captured when arming the painter.
 * @param selection - Completed cell selection. @param normal - Default canvas font. @param filter - Rows excluded by the active filter view.
 * @returns A style-only workbook edit, or undefined when the target already has those styles. */
export function planGridFormatPainter(workbook: WorkbookSession, source: GridClipboardFormats, selection: WorkbookRange,
  normal?: WorkbookCellAppearance, filter = workbook.filteredRows(selection.sheetId)): WorkbookCommandCall | undefined {
  const height = source.indexes.length, width = source.indexes[0]!.length;
  const target = workbookRangeSize(selection) === 1
    ? placeClipboardMatrix(workbook, selection, height, width, "visible", filter)
    : painterSelection(workbook, selection, filter);
  const { rows, columns, range } = target;
  const length = columns?.length ?? range.endColumn - range.startColumn + 1;
  if (!rows.length || !length) return;
  const indexes = rows.map((_, index) => Array.from({ length }, (__, column) => source.indexes[index % height]![column % width]!));
  const formats = planClipboardFormats(source, indexes, target, workbook, false, normal);
  if (formats) return { name: "pasteCells", target: range, params: { formats, ...clipboardOffsets(target) } };
}
