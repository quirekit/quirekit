import { workbookRangesOverlap } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookStyleDelta } from "./types";

/** @param sheetId - Owner of the deltas. @param points - Differences at actual formatted positions.
 * @param empty - A fresh accumulator. @param add - Adds a contribution to the accumulator.
 * @returns A range accumulator that prunes disjoint branches and combines fully covered branches in one step. */
export function indexWorkbookStyleDeltas<Totals>(sheetId: string, points: WorkbookStyleDelta<Totals>[],
  empty: () => Totals, add: (result: Totals, value: Totals) => Totals) {
  points.sort((a, b) => a.row - b.row || a.column - b.column);

  /** @param start - Inclusive index. @param end - Exclusive index.
   * @returns Coverage, totals and the query operation for one partition. */
  function partition(start: number, end: number): {
    bounds: WorkbookRange;
    totals: Totals;
    accumulate: (range: WorkbookRange, result: Totals) => Totals;
  } {
    let totals = empty();
    const middle = start + Math.floor((end - start) / 2);
    const before = end - start > 32 ? partition(start, middle) : undefined;
    const after = before ? partition(middle, end) : undefined;
    let startColumn = Infinity;
    let endColumn = -Infinity;
    if (before && after) {
      startColumn = Math.min(before.bounds.startColumn, after.bounds.startColumn);
      endColumn = Math.max(before.bounds.endColumn, after.bounds.endColumn);
      totals = add(add(totals, before.totals), after.totals);
    } else {
      for (let index = start; index < end; index++) {
        const point = points[index]!;
        startColumn = Math.min(startColumn, point.column);
        endColumn = Math.max(endColumn, point.column);
        totals = add(totals, point.totals);
      }
    }
    const bounds = { sheetId, startRow: points[start]!.row, endRow: points[end - 1]!.row, startColumn, endColumn };

    /** @param range - Rectangle in the same worksheet. @param result - Running totals.
     * @returns The accumulator with the overlapping deltas applied. */
    function accumulate(range: WorkbookRange, result: Totals): Totals {
      if (!workbookRangesOverlap(range, bounds)) return result;
      if (range.startRow <= bounds.startRow && range.endRow >= bounds.endRow
        && range.startColumn <= bounds.startColumn && range.endColumn >= bounds.endColumn) {
        return add(result, totals);
      }
      if (before && after) {
        return after.accumulate(range, before.accumulate(range, result));
      }
      for (let index = start; index < end; index++) {
        const { row, column, totals } = points[index]!;
        if (row >= range.startRow && row <= range.endRow && column >= range.startColumn && column <= range.endColumn) {
          result = add(result, totals);
        }
      }
      return result;
    }
    return { bounds, totals, accumulate };
  }

  return points.length ? partition(0, points.length).accumulate : undefined;
}
