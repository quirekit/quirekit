import { WorkbookError } from "../../model/error";
import { workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookAutoFilter, WorkbookFilterColumn } from "../types";
import { workbookRankCutoff, workbookRankNumber } from "./rank";
import { workbookRelativeDateWindow } from "./relative-dates";
import { evaluateWorkbookFilter } from "./conditions";
import { copyWorkbookAutoFilter } from "./rules";
import type { WorkbookFilterReader } from "./types";

/** @param range - Filter rectangle including the header. @param columns - Requested rules in physical worksheet coordinates.
 * @param reader - Current formula results and effective styles. @param reference - Clock of this application.
 * @returns Detached criteria and last-applied row visibility. */
export function resolveWorkbookFilter(range: WorkbookRange, columns: readonly WorkbookFilterColumn[], reader: WorkbookFilterReader,
  reference = new Date()): WorkbookAutoFilter {
  if ((range.endRow - range.startRow) * columns.length > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "Choose fewer rows or columns for this filter.");
  }
  const proposed = copyWorkbookAutoFilter({ range, columns, hiddenRows: [] });
  if (!proposed.columns.length) return proposed;

  // Rankings are measured against the original column before intersecting the active predicates.
  const applied = proposed.columns.map(entry => {
    if (entry.rule.kind === "relativeDate") {
      return { ...entry, dateWindow: workbookRelativeDateWindow(entry.rule.preset, reference, reader.dateSystem) };
    }
    if (entry.rule.kind !== "rank") return entry;
    const numbers: number[] = [];
    for (let row = range.startRow + 1; row <= range.endRow; row++) {
      const value = workbookRankNumber(reader.result(row, entry.column));
      if (value !== undefined) numbers.push(value);
    }
    return { ...entry, cutoff: workbookRankCutoff(entry.rule, numbers) };
  });
  const hiddenRows = evaluateWorkbookFilter(range, applied, reader.result, reader.dateSystem,
    (row, column) => reader.format(row, column).numberFormat, reader.paint, reader.icon);
  return copyWorkbookAutoFilter({ ...proposed, columns: applied, hiddenRows });
}
