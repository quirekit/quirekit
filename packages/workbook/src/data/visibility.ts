import type { WorkbookRange } from "../model/types";
import type { WorkbookAutoFilter, WorkbookFilterVisibility } from "./types";

const visibleRows: readonly number[] = Object.freeze([]);

/** @param filters - Independent filters from the same worksheet.
 * @returns A sorted row mask that preserves all active reasons for filter hiding. */
export function combineWorkbookFilteredRows(filters: Iterable<WorkbookAutoFilter | null | undefined>): readonly number[] {
  let first = visibleRows;
  let union: Set<number> | undefined;
  for (const filter of filters) {
    if (!filter?.hiddenRows.length) continue;
    if (!first.length) first = filter.hiddenRows;
    else {
      union ??= new Set(first);
      for (const row of filter.hiddenRows) union.add(row);
    }
  }
  return union ? Object.freeze([...union].sort((a, b) => a - b)) : first;
}

/** @param range - Selection on one worksheet. @param filter - Owner or combined mask.
 * @returns Filtered rows of the selected worksheet. */
function filteredRows(range: WorkbookRange, filter: WorkbookFilterVisibility): readonly number[] {
  if (!filter) return visibleRows;
  if ("range" in filter) return range.sheetId === filter.range.sheetId ? filter.hiddenRows : visibleRows;
  return filter;
}

/** @param rows - Sorted worksheet rows. @param row - First row of an affected range.
 * @returns Index of the first listed row at or after the range's start. */
export function firstWorkbookRowAtOrAfter(rows: readonly number[], row: number): number {
  let start = 0;
  let end = rows.length;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (rows[middle]! < row) start = middle + 1;
    else end = middle;
  }
  return start;
}

/** @param range - Physical range on one worksheet. @param filter - Its worksheet filter.
 * @returns Whether applying a rectangular edit could touch a row hidden by the filter. */
export function workbookFilterHidesRows(range: WorkbookRange, filter: WorkbookFilterVisibility): boolean {
  const rows = filteredRows(range, filter);
  const row = rows[firstWorkbookRowAtOrAfter(rows, range.startRow)];
  return row !== undefined && row <= range.endRow;
}

/** @param range - Physical selection. @param filter - Its worksheet filter.
 * @returns Contiguous ranges for the selection's visible rows. */
export function visibleWorkbookRowRanges(range: WorkbookRange, filter: WorkbookFilterVisibility): readonly WorkbookRange[] {
  const rows = filteredRows(range, filter);
  let index = firstWorkbookRowAtOrAfter(rows, range.startRow);
  if ((rows[index] ?? Infinity) > range.endRow) return [range];
  const ranges: WorkbookRange[] = [];
  let startRow = range.startRow;
  for (; index < rows.length; index++) {
    const hiddenRow = rows[index]!;
    if (hiddenRow > range.endRow) break;
    if (hiddenRow > startRow) ranges.push({ ...range, startRow, endRow: hiddenRow - 1 });
    startRow = hiddenRow + 1;
  }
  if (startRow <= range.endRow) ranges.push({ ...range, startRow });
  return ranges;
}
