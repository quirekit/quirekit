import { WorkbookError } from "../../model/error";
import { workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { firstWorkbookRowAtOrAfter } from "../visibility";
import { workbookFillRanges } from "./ranges";
import type { WorkbookFillLayout, WorkbookFillOptions } from "./types";

/** @param values - Sorted physical coordinates. @returns Inclusive runs for rectangular authorization. */
function spans(values: readonly number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const index of values) {
    const previous = runs.at(-1);
    if (previous && previous[1] + 1 === index) previous[1] = index;
    else runs.push([index, index]);
  }
  return runs;
}

/** @param sheetId - Source worksheet. @param rows - Included physical rows.
 * @param columns - Included physical columns. @returns Exact rectangles without any gaps. */
function rectangles(sheetId: string, rows: readonly number[], columns: readonly number[]): WorkbookRange[] {
  const columnRuns = spans(columns);
  const ranges: WorkbookRange[] = [];
  for (const [startRow, endRow] of spans(rows)) {
    for (const [startColumn, endColumn] of columnRuns) ranges.push({ sheetId, startRow, endRow, startColumn, endColumn });
  }
  return ranges;
}

/** @param positions - Ordered visible coordinates. @param start - First candidate. @param end - Last candidate.
 * @returns Whether at least one included coordinate is in the interval. */
function overlaps(positions: readonly number[], start: number, end: number): boolean {
  return (positions[firstWorkbookRowAtOrAfter(positions, start)] ?? Infinity) <= end;
}

/** @param target - Physical enclosure of a projected selection. @param offsets - Requested relative positions.
 * @param visible - Sorted rows admitted by the shared and manual visibility masks.
 * @returns Canonical coordinates in the requested order, with no aliases or hidden members. */
function orderedRows(target: WorkbookRange, offsets: readonly number[], visible: readonly number[]): number[] {
  const remaining = new Set(visible);
  return offsets.map(offset => {
    const row = target.startRow + offset;
    if (!Number.isInteger(offset) || !remaining.delete(row)) {
      throw new WorkbookError("invalid-input", "填充行必须在指定范围内可见且不能重复。");
    }
    return row;
  });
}

/** @param target - Samples and destinations, in physical worksheet coordinates.
 * @param options - Source edge and visibility policy.
 * @param filtered - Sorted rows excluded by shared filters.
 * @param hidden - Manual and outline visibility at this revision.
 * @returns Exact visible coordinates and authorization strips for preview and execution. */
export function workbookFillLayout(target: WorkbookRange, options: WorkbookFillOptions, filtered: readonly number[],
  hidden: (axis: "row" | "column", index: number) => boolean): WorkbookFillLayout {
  if (workbookRangeSize(target) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "填充区域过大，请缩小选区。");
  }
  const ranges = workbookFillRanges(target, options.direction, options.sourceLength);
  const { sheetId, startRow, endRow, startColumn, endColumn } = target;
  const { skipRowOffsets: skip, rowOffsets: order, visibleOnly } = options;
  if (order && (!visibleOnly || skip || !order.length || order.length > endRow - startRow + 1)) {
    throw new WorkbookError("invalid-input", "请为可见单元格填充指定一种有效的行序。");
  }
  if (skip && (!visibleOnly || !skip.length || skip.some((offset, i) => !Number.isInteger(offset)
    || offset < 0 || offset > endRow - startRow || i > 0 && offset <= skip[i - 1]!))) {
    throw new WorkbookError("invalid-input", "请按升序指定填充区域内要跳过的行。");
  }

  // Keep physical bands fixed. A missing sample must never turn a destination into an input.
  const rows: number[] = [], columns: number[] = [];
  let cursor = firstWorkbookRowAtOrAfter(filtered, startRow), extra = 0;
  for (let row = startRow; row <= endRow; row++) {
    const excluded = filtered[cursor] === row;
    if (excluded) cursor++;
    if (skip?.[extra] === row - startRow) { extra++; continue; }
    if (!excluded && !hidden("row", row)) rows.push(row);
    else if (!visibleOnly) throw new WorkbookError("command-unavailable", excluded
      ? "请清除筛选或选择连续可见的填充区域。" : "填充区域包含隐藏行。");
  }
  for (let column = startColumn; column <= endColumn; column++) {
    if (!hidden("column", column)) columns.push(column);
    else if (!visibleOnly) throw new WorkbookError("command-unavailable", "填充区域包含隐藏列。");
  }
  // A projected order is already filtered. Slice it in screen order, preserving the physical ids for translation.
  const { vertical, source } = ranges;
  const sequence = order ? orderedRows(target, order, rows) : rows;
  const positions = vertical ? sequence : columns, lanes = vertical ? columns : sequence;
  const samples: number[] = [], outputs: number[] = [];
  if (vertical && order) {
    const down = options.direction === "down";
    const split = down ? options.sourceLength : positions.length - options.sourceLength;
    for (const [i, row] of positions.entries()) ((i < split) === down ? samples : outputs).push(row);
  } else {
    const first = vertical ? source.startRow : source.startColumn;
    const last = vertical ? source.endRow : source.endColumn;
    for (const index of positions) (index >= first && index <= last ? samples : outputs).push(index);
  }
  if (!samples.length || !outputs.length || !lanes.length) {
    throw new WorkbookError("command-unavailable", "填充区域需要可见的样本和目标单元格。");
  }

  // Authorize the Cartesian product of contiguous runs, never the enclosing rectangle.
  const selectedRows = order ? [...sequence].sort((a, b) => a - b) : rows;
  const readRows = !vertical ? selectedRows : order ? [...samples].sort((a, b) => a - b) : samples;
  const writtenRows = !vertical ? selectedRows : order ? [...outputs].sort((a, b) => a - b) : outputs;
  const writtenColumns = vertical ? columns : outputs;
  return {
    vertical, samples, outputs, lanes,
    source: order ? { ...source, startRow: readRows[0]!, endRow: readRows.at(-1)! } : source,
    destination: order ? { ...ranges.destination, startRow: writtenRows[0]!, endRow: writtenRows.at(-1)! } : ranges.destination,
    reads: rectangles(sheetId, readRows, vertical ? columns : samples),
    writes: rectangles(sheetId, writtenRows, writtenColumns),
    hasGaps: !!order || rows.length !== endRow - startRow + 1 || columns.length !== endColumn - startColumn + 1,
    intersects(range, writesOnly) {
      return range.sheetId === sheetId && overlaps(writesOnly ? writtenRows : selectedRows, range.startRow, range.endRow)
        && overlaps(writesOnly ? writtenColumns : columns, range.startColumn, range.endColumn);
    }
  };
}
