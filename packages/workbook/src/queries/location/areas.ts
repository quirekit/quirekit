import { WorkbookError } from "../../model/error";
import { workbookColumns, workbookTransactionCommandLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";

/** @param ranges - Exact result rectangles. @returns The ordered selection within the supported area count. */
export function orderedWorkbookLocations(ranges: readonly WorkbookRange[]): WorkbookRange[] {
  if (ranges.length > workbookTransactionCommandLimit) {
    throw new WorkbookError("resource-limit", "选择结果超过 200 个区域，请缩小定位范围。");
  }
  return [...ranges].sort((a, b) => a.startRow - b.startRow || a.startColumn - b.startColumn);
}

/** @param sheetId - Owner of the worksheet cells. @param points - Coordinates encoded as row times worksheet width plus column.
 * @returns Disjoint rectangles, coalescing identical column runs on consecutive rows. */
export function packWorkbookLocationCells(sheetId: string, points: readonly number[]): WorkbookRange[] {
  const ordered = [...points].sort((a, b) => a - b);
  const areas: WorkbookRange[] = [];
  const trailing = new Map<number, number>();
  for (let cursor = 0; cursor < ordered.length;) {
    const first = ordered[cursor++]!;
    const row = Math.floor(first / workbookColumns);
    const startColumn = first % workbookColumns;
    let last = first;
    while (cursor < ordered.length && ordered[cursor]! <= last + 1 && Math.floor(ordered[cursor]! / workbookColumns) === row) {
      last = ordered[cursor++]!;
    }
    const endColumn = last % workbookColumns;
    const key = startColumn * workbookColumns + endColumn;
    const previous = trailing.get(key);
    if (previous !== undefined && areas[previous]!.endRow === row - 1) areas[previous] = { ...areas[previous]!, endRow: row };
    else {
      if (areas.length === workbookTransactionCommandLimit) {
        throw new WorkbookError("resource-limit", "选择结果超过 200 个区域，请缩小定位范围。");
      }
      trailing.set(key, areas.length);
      areas.push({ sheetId, startRow: row, endRow: row, startColumn, endColumn });
    }
  }
  return areas;
}

/** @param start - First coordinate. @param end - Last coordinate. @param hidden - Whether to omit the position.
 * @returns Inclusive axis bands with the hidden positions removed. */
function* visibleBands(start: number, end: number, hidden: (index: number) => boolean): IterableIterator<readonly [number, number]> {
  let first = start;
  for (let index = start; index <= end; index++) if (hidden(index)) {
    if (index > first) yield [first, index - 1];
    first = index + 1;
  }
  if (first <= end) yield [first, end];
}

/** @param scope - Worksheet rectangle. @param rowHidden - Effective row mask. @param columnHidden - Effective column mask.
 * @returns Their visible rectangular intersections without expanding to individual cells. */
export function visibleWorkbookLocations(scope: WorkbookRange, rowHidden: (row: number) => boolean, columnHidden: (column: number) => boolean): WorkbookRange[] {
  const { startRow: firstRow, endRow: lastRow, startColumn: firstColumn, endColumn: lastColumn } = scope;
  const columns = [...visibleBands(firstColumn, lastColumn, columnHidden)];
  if (!columns.length) return [];
  const result: WorkbookRange[] = [];
  for (const [startRow, endRow] of visibleBands(firstRow, lastRow, rowHidden)) {
    if (result.length + columns.length > workbookTransactionCommandLimit) {
      throw new WorkbookError("resource-limit", "选择结果超过 200 个区域，请缩小定位范围。");
    }
    for (const [startColumn, endColumn] of columns) result.push({ sheetId: scope.sheetId, startRow, endRow, startColumn, endColumn });
  }
  return result;
}
