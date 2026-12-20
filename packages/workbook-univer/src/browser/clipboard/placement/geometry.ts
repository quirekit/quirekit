import { firstWorkbookRowAtOrAfter, workbookColumns, workbookFilterHidesRows, workbookRangeContains,
  workbookRangeSize, workbookRows, workbookTransactionCellLimit, type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import type { GridClipboardDestination } from "../types";
import { visibleClipboardAxis } from "./visibility";

const mismatch = "选区行列数必须是复制区域的整数倍，请改选单个起始格或调整选区。";

/** @param workbook - Destination workbook. @param target - Actual writes after applying filters and private sort order.
 * @returns Whether a merged cell intersects a pasted row, ignoring hidden gaps in the bounding rectangle. */
export function intersectsPastedMerge(workbook: WorkbookSession, target: GridClipboardDestination): boolean {
  return workbook.mergedRanges(target.range.sheetId, target.range).some(merge => {
    const row = target.rows[firstWorkbookRowAtOrAfter(target.rows, merge.startRow)];
    if (row === undefined || row > merge.endRow) return false;
    if (!target.columns) return true;
    const column = target.columns[firstWorkbookRowAtOrAfter(target.columns, merge.startColumn)];
    return column !== undefined && column <= merge.endColumn;
  });
}

/** @param workbook - Visible row authority. @param range - Selected target before placement.
 * @param height - Oriented matrix rows. @param width - Oriented matrix columns.
 * @param mode - Cut moves once. Only visible paste may span hidden dimensions.
 * @param filter - Current view's filter mask.
 * @returns Bounded destination and its actual displayed rows, before mapping any private sort. */
export function placeClipboardMatrix(workbook: WorkbookSession, range: WorkbookRange, height: number, width: number,
  mode: "copy" | "cut" | "visible", filter = workbook.filteredRows(range.sheetId)): GridClipboardDestination {
  const { sheetId, startRow, startColumn } = range;
  const rowCount = range.endRow - startRow + 1;
  const columnCount = range.endColumn - startColumn + 1;
  const single = workbookRangeSize(range) === 1;
  const heading = rowCount === workbookRows || columnCount === workbookColumns;
  // A selected merge represents one input. Headings must never turn a small paste into a sheet-wide write.
  const merged = !single && !heading && height === 1 && width === 1
    && workbook.mergedRanges(sheetId, range).some(item => workbookRangeContains(item, range) && workbookRangeContains(range, item));
  const fill = !single && !heading && !merged && mode !== "cut";
  const columns = fill ? columnCount : width;
  const count = fill ? rowCount : height;
  const endColumn = startColumn + columns - 1;
  if (endColumn >= workbookColumns || startRow + count > workbookRows) throw new Error("粘贴区域超出工作表范围。");
  if (count * columns > workbookTransactionCellLimit) throw new Error("请选择较小的区域粘贴。");
  if (!single && !fill && (width > columnCount || height > rowCount)) throw new Error("目标选区太小，请改选单个起始格或扩大选区。");

  const target = { sheetId, startRow, endRow: startRow + count - 1, startColumn, endColumn };
  if (mode !== "visible" && workbookFilterHidesRows(target, filter)) {
    throw new Error("粘贴区域包含筛选隐藏的行，请选择连续可见的区域或仅粘贴到可见单元格。");
  }
  if (mode !== "visible") {
    if (workbook.hasHiddenDimensions(target)) {
      if (mode === "cut") throw new Error("移动目标含隐藏或折叠的行列，请另选连续可见的区域。");
      throw new Error("粘贴区域含隐藏或折叠的行列，请选择连续区域或仅粘贴到可见单元格。");
    }
    if (columns % width || count % height) throw new Error(mismatch);
    return { range: target, rows: Array.from({ length: count }, (_, index) => startRow + index) };
  }

  // A single anchor may expand in either direction. An explicit selection bounds every tile, including the last.
  const bounds = single ? { ...target, endRow: workbookRows - 1, endColumn: workbookColumns - 1 } : range;
  const positions = visibleClipboardAxis(workbook, bounds, "column", columns);
  if (positions.length < width) throw new Error("目标选区的可见列不足，无法放下复制的内容。");
  if (positions.length % width) throw new Error("选区的可见列数必须是复制区域列数的整数倍。");
  const rows = visibleClipboardAxis(workbook, bounds, "row", count, filter);
  if (rows.length < height) throw new Error("目标选区的可见行不足，无法放下复制的内容。");
  if (rows.length % height) throw new Error("选区的可见行数必须是复制区域行数的整数倍。");
  const left = positions[0]!, right = positions.at(-1)!;
  return { range: { sheetId, startRow: rows[0]!, endRow: rows.at(-1)!, startColumn: left, endColumn: right }, rows,
    ...(right - left + 1 !== positions.length && { columns: positions }) };
}
