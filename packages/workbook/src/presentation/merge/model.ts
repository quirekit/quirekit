import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import { validateWorkbookRange, workbookRangeSize } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";

/** @param range - One worksheet rectangle. @returns Coordinate key within that worksheet. */
export function workbookMergeKey({ startRow, startColumn, endRow, endColumn }: WorkbookRange): string {
  return `${startRow}/${startColumn}/${endRow}/${endColumn}`;
}

/** @param sheetId - Owner of the merges. @param items - Authored rectangles.
 * @returns Detached, ordered geometry and position queries. */
export function indexWorkbookMerges(sheetId: string, items: readonly WorkbookRange[]) {
  const ranges = Object.freeze(items.map(item => {
    validateWorkbookRange(item);
    if (item.sheetId !== sheetId || workbookRangeSize(item) < 2) {
      throw new WorkbookError("invalid-input", "A merged range must contain multiple cells in its own worksheet.");
    }
    const { startRow, startColumn, endRow, endColumn } = item;
    return Object.freeze({ sheetId, startRow, startColumn, endRow, endColumn });
  }).sort((left, right) => left.startRow - right.startRow || left.startColumn - right.startColumn));
  const scan = indexWorkbookRanges(ranges, range => range);
  if (ranges.some(range => scan(range, other => other !== range))) {
    throw new WorkbookError("invalid-input", "Merged ranges cannot overlap.");
  }
  return {
    ranges,
    /** @param target - Rectangle in this worksheet. @returns Complete merged ranges intersecting the rectangle. */
    overlapping(target: WorkbookRange): readonly WorkbookRange[] {
      const items: WorkbookRange[] = [];
      scan(target, range => { items.push(range); return false; });
      return Object.freeze(items);
    },
    /** @param address - Position to evaluate. @returns Whether it is a non-anchor cell inside a merge. */
    covered({ sheetId, row, column }: WorkbookAddress): boolean {
      return scan({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column },
        range => range.startRow !== row || range.startColumn !== column);
    }
  };
}

/** @param left - Ordered merge ranges at the retained revision. @param right - New ordered ranges.
 * @returns Whether both sets describe the same geometry. */
export function sameWorkbookMerges(left: readonly WorkbookRange[] = [], right: readonly WorkbookRange[] = []): boolean {
  return left === right || (left.length === right.length && left.every((range, index) => workbookMergeKey(range) === workbookMergeKey(right[index]!)));
}
