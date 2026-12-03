import type { WorkbookRange } from "../../model/types";
import type { WorkbookAutoFilter } from "../types";

/** @param range - Existing valid header and data range. @param lastRow - Last authored worksheet row.
 * @param tables - Native tables on the same worksheet that own their own filter geometry.
 * @returns The extended range, keeping the same header and stopping before any table in its columns. */
export function growWorkbookFilterRange(range: WorkbookRange, lastRow: number, tables: readonly WorkbookRange[]): WorkbookRange {
  let endRow = Math.max(range.endRow, lastRow);
  for (const table of tables) {
    if (table.startRow > range.endRow && table.startRow <= endRow
      && table.startColumn <= range.endColumn && range.startColumn <= table.endColumn) endRow = table.startRow - 1;
  }
  return endRow === range.endRow ? range : Object.freeze({ ...range, endRow });
}

/** @param before - Previous filter. @param after - Resulting filter.
 * @returns Whether the worksheet row visibility changed independently of the filter aperture. */
export function workbookFilterVisibilityChanged(before?: WorkbookAutoFilter | null, after?: WorkbookAutoFilter | null): boolean {
  const left = before?.hiddenRows, right = after?.hiddenRows;
  return left !== right && ((left?.length ?? 0) !== (right?.length ?? 0)
    || Boolean(left?.some((row, index) => row !== right?.[index])));
}
