import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange, parseWorkbookRange, workbookRangeSize, workbookRows, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookMergeTablesOptions, WorkbookTablePlan, WorkbookTableReader } from "../types";
import type { WorkbookMergeRecipe } from "./types";

/** @param recipe - Saved source coordinates and output anchor. @param reader - Data on the current revision.
 * @returns Merge parameters resolved against the same revision as the preview. */
export function refreshWorkbookMergeOptions(recipe: WorkbookMergeRecipe, reader: WorkbookTableReader): WorkbookMergeTablesOptions {
  const { output, options: { autoRefresh, ...options } } = recipe;
  const sources = options.followSourceRows ? extendingWorkbookMergeSources(options.sources, reader) : options.sources;
  const start = formatWorkbookRange({ ...output, endRow: output.startRow, endColumn: output.startColumn });
  return { ...options, sources, destination: { kind: "range", sheetId: output.sheetId, start } };
}

/** @param sources - Fixed starting rectangles in source order. @param reader - Current authored data.
 * @returns Sources extended through added records, bounded by the next selected block in the same columns. */
function extendingWorkbookMergeSources(sources: WorkbookMergeTablesOptions["sources"], reader: WorkbookTableReader): WorkbookMergeTablesOptions["sources"] {
  return workbookMergeSourceWindows(sources, true).map(({ range, limit }) => {
    let endRow = range.endRow;
    if (endRow < limit) {
      const tail = { ...range, startRow: endRow + 1, endRow: limit };
      for (const row of reader.inputRows(tail)) endRow = Math.max(endRow, row);
    }
    return { sheetId: range.sheetId, range: formatWorkbookRange({ ...range, endRow }) };
  });
}

/** @param sources - Saved source references in order. @param follow - Whether new rows may extend a range.
 * @returns Original rectangles and their independent append boundaries. */
export function workbookMergeSourceWindows(sources: WorkbookMergeTablesOptions["sources"], follow: boolean) {
  const ranges = sources.map(({ sheetId, range }) => parseWorkbookRange(sheetId, range));
  return ranges.map(range => {
    let limit = follow ? workbookRows - 1 : range.endRow;
    // A later selected block retains its own header and row policy.
    if (follow) for (const other of ranges) {
      if (other.sheetId === range.sheetId && other.startRow > range.endRow
        && other.endColumn >= range.startColumn && other.startColumn <= range.endColumn) limit = Math.min(limit, other.startRow - 1);
    }
    return { range, limit };
  });
}

/** @param plan - Newly projected table. @param recipe - Previously written extent with the same anchor.
 * @param reader - Current contents. @returns Exact writes and old portions that must be cleared together. */
export function reviewWorkbookMergeRefresh(plan: WorkbookTablePlan, recipe: WorkbookMergeRecipe, reader: WorkbookTableReader): WorkbookTablePlan {
  const old = recipe.output, output = plan.preview.outputs[0]!, next = output.target!;
  const cleared: WorkbookRange[] = [];
  if (!output.rows) cleared.push(old);
  else {
    if (old.endRow > next.endRow) cleared.push({ ...old, startRow: next.endRow + 1 });
    if (old.endColumn > next.endColumn) cleared.push({ ...old, startColumn: next.endColumn + 1, endRow: Math.min(old.endRow, next.endRow) });
  }
  const cells = cleared.reduce((total, range) => total + workbookRangeSize(range), output.rows ? workbookRangeSize(next) : 0);
  if (cells > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "The refreshed merge exceeds the output cell limit.");
  let collisions = plan.preview.collisions;
  for (const range of cleared) {
    if (reader.mergedRanges(range).length) throw new WorkbookError("command-unavailable", "Unmerge cells in the old result before refreshing it.");
    collisions += countWorkbookMergeCollisions(range, reader);
  }
  return { ...plan, refresh: recipe, preview: Object.freeze({
    ...plan.preview, kind: "remergeTables", collisions, cleared: Object.freeze(cleared.map(range => Object.freeze(range)))
  }) };
}

/** @param range - Bounded output rectangle. @param reader - Current input and link state.
 * @returns Existing entries that require confirmation before being replaced or cleared. */
export function countWorkbookMergeCollisions(range: WorkbookRange, reader: WorkbookTableReader): number {
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  let count = 0;
  for (let row = startRow; row <= endRow; row++) {
    for (let column = startColumn; column <= endColumn; column++) {
      if (reader.occupied({ sheetId, row, column })) count++;
    }
  }
  return count;
}
