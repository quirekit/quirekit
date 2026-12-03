import { copyWorkbookSortState, workbookSortKeyRange } from "../../../data/sort/state";
import { formatWorkbookColumn, parseWorkbookColumn } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { mapWorkbookRange } from "../../../structure/map";
import type { WorkbookAxisSplice } from "../../../structure/types";
import type { WorkbookNamedViewSort } from "./types";

/** @param sort - Criteria stored independently of the data rows. @param range - Current filter including its header.
 * @returns Validated immutable row sort options. */
export function copyWorkbookNamedViewSort(sort: WorkbookNamedViewSort, range: WorkbookRange): WorkbookNamedViewSort {
  const { keys, caseSensitive, sortMethod } = copyWorkbookSortState({ keys: sort.keys,
    caseSensitive: sort.caseSensitive, sortMethod: sort.sortMethod, range, axis: undefined });
  return Object.freeze({ keys: keys as WorkbookNamedViewSort["keys"], ...(caseSensitive && { caseSensitive }), ...(sortMethod && { sortMethod }) });
}

/** @param sort - Existing personal comparison keys. @param owner - Surviving filter bounds.
 * @returns Only keys still inside the filter after a resize. */
export function reconcileWorkbookNamedViewSort(sort: WorkbookNamedViewSort | undefined, owner: WorkbookRange): WorkbookNamedViewSort | undefined {
  if (!sort) return;
  const keys = sort.keys.filter(key => {
    const column = parseWorkbookColumn(key.column);
    return column >= owner.startColumn && column <= owner.endColumn;
  });
  if (keys.length) return keys.length === sort.keys.length ? sort : { ...sort, keys };
}

/** @param sort - Keys in pre-edit worksheet coordinates. @param range - Previous filter range.
 * @param splice - Published row or column structural change. @returns Keys still attached to their original columns. */
export function relocateWorkbookNamedViewSort(sort: WorkbookNamedViewSort | undefined, range: WorkbookRange,
  splice: WorkbookAxisSplice): WorkbookNamedViewSort | undefined {
  if (!sort || splice.axis === "row") return sort;
  const keys = sort.keys.flatMap(key => {
    const lane = mapWorkbookRange(workbookSortKeyRange(range, key), splice);
    return lane ? [{ ...key, column: formatWorkbookColumn(lane.startColumn) }] : [];
  });
  if (keys.length) return { ...sort, keys };
}
