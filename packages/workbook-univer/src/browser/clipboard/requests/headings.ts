import { getIntersectRange } from "@univerjs/core";
import { workbookColumns, workbookRows, workbookTransactionCellLimit, type WorkbookAddress, type WorkbookDimensionAxis,
  type WorkbookRange, type WorkbookSession } from "@quirekit/workbook";
import { readGridPresentation } from "../../projection/source";
import type { WorkbookGridOptions } from "../../types";
import { clipboardCapacityMessage } from "../payload";
import type { GridClipboardSelection } from "../types";

/** @param target - Selection as mounted by the grid, which may expose only part of a full row or column.
 * @returns Logical paste bounds. Only an explicit heading gets single-placement semantics. */
export function pasteBounds({ range, axis }: GridClipboardSelection): WorkbookRange {
  if (axis === "column") return { ...range, startRow: 0, endRow: workbookRows - 1 };
  if (axis === "row") return { ...range, startColumn: 0, endColumn: workbookColumns - 1 };
  return range;
}

/** @param workbook - Host-provided session. @param range - Canonical source rectangle.
 * @returns Sparse input and link positions, including on hosts predating the position reader. */
function* contentPositions(workbook: WorkbookSession, range: WorkbookRange): Iterable<WorkbookAddress> {
  if (workbook.readContentPositions) return yield* workbook.readContentPositions(range);
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  for (const { row, column } of workbook.readInputCells(range)) yield { sheetId, row, column };
  const sheet = readGridPresentation(workbook).sheets.find(item => item.id === sheetId);
  for (const { row, column } of sheet?.hyperlinks ?? []) {
    if (row >= startRow && row <= endRow && column >= startColumn && column <= endColumn) yield { sheetId, row, column };
  }
}

/** @param options - Current grid session and visual ordering. @param range - Displayed heading selection.
 * @param axis - Selected heading kind. @param filter - Rows hidden by the current view. @param cut - Whether both endpoints count.
 * @returns The span through the last visible content, or no payload for an empty heading. */
export function headingContent(options: WorkbookGridOptions, range: WorkbookRange, axis: WorkbookDimensionAxis,
  filter: readonly number[], cut: boolean): WorkbookRange | undefined {
  const { workbook } = options;
  const { sheetId } = range;
  const order = options.filterView?.rowProjection?.(sheetId);
  const column = axis === "column";
  const { rows, columns } = workbook.visibleCellBands(range, filter);
  if (!rows.length || !columns.length) return;
  const along = column ? rows : columns;
  const across = column ? columns : rows;

  // Count visible coordinates before the dense copy. Never truncate a real value to make the clipboard fit.
  const width = across.reduce((count, band) => count + band.last - band.first + 1, 0);
  let allowance = Math.floor(workbookTransactionCellLimit / (cut ? 2 : 1) / width);
  let limit = -1;
  for (const { first, last } of along) {
    if (!allowance) break;
    limit = Math.min(last, first + allowance - 1);
    allowance -= limit - first + 1;
  }
  let end = -1;
  /** @param position - Last occupied visible row or column of a source fragment. */
  function include(position: number): void {
    if (position > limit) throw new Error(clipboardCapacityMessage);
    end = Math.max(end, position);
  }

  // Look up sparse positions in storage order, but trim in display order so filtered and sorted tails stay private.
  for (const area of order?.sourceAreas(range) ?? [range]) {
    for (const address of contentPositions(workbook, area)) {
      const display = order?.display(address) ?? address;
      const position = column ? display.row : display.column;
      if (position > end && !workbook.isCellHidden(display, filter)) include(position);
    }
  }
  // A spill can intersect the selected band even when its formula lives outside it.
  for (const { range: spill } of workbook.formulaSpills()) {
    if (spill.sheetId !== sheetId) continue;
    for (const displayed of order?.displayAreas(spill) ?? [spill]) {
      const overlap = getIntersectRange(displayed, range);
      if (!overlap) continue;
      const visible = workbook.visibleCellBands({ sheetId, ...overlap }, filter);
      if (visible.rows.length && visible.columns.length) include((column ? visible.rows : visible.columns).at(-1)!.last);
    }
  }
  if (end < 0) return;
  return column ? { ...range, endRow: end } : { ...range, endColumn: end };
}
