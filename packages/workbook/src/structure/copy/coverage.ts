import type { WorkbookRange } from "../../model/types";
import { mapWorkbookAxisSpan } from "../map";
import { workbookRangeAxisSpan } from "../move";
import type { WorkbookAxisSplice } from "../types";

/** @param range - Original coverage. @param splice - Insertion reserved for the source's own copied rules.
 * @returns Coverage of the old cells, with a gap left for the inserted band. */
export function mapWorkbookCopiedInsertionCoverage(range: WorkbookRange, splice: WorkbookAxisSplice): WorkbookRange[] {
  if (range.sheetId !== splice.sheetId) return [range];
  const row = splice.axis === "row";
  return mapWorkbookAxisSpan(workbookRangeAxisSpan(range, splice.axis), splice).map(({ first, last }) => row
    ? { ...range, startRow: first, endRow: last } : { ...range, startColumn: first, endColumn: last });
}
