import { workbookRows } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { isWorkbookTextValidationType } from "../../../data/validation/text";
import type { WorkbookValidationRule } from "../../../data/validation/types";
import { mapWorkbookCopiedInsertionCoverage } from "../../../structure/copy/coverage";
import { mapWorkbookRange } from "../../../structure/map";
import type { WorkbookAxisSplice } from "../../../structure/types";

/** @param range - Rectangle to preserve. @param cut - Overlapping rectangle being replaced.
 * @returns Disjoint untouched strips around the intersection, without enumerating cells. */
export function subtractWorkbookValidationCoverage(range: WorkbookRange, cut: WorkbookRange): WorkbookRange[] {
  const { startRow, endRow, startColumn, endColumn } = range;
  const first = Math.max(startRow, cut.startRow), last = Math.min(endRow, cut.endRow);
  const pieces: WorkbookRange[] = [];
  if (startRow < first) pieces.push({ ...range, endRow: first - 1 });
  if (last < endRow) pieces.push({ ...range, startRow: last + 1 });
  if (startColumn < cut.startColumn) pieces.push({ ...range, startRow: first, endRow: last, endColumn: cut.startColumn - 1 });
  if (cut.endColumn < endColumn) pieces.push({ ...range, startRow: first, endRow: last, startColumn: cut.endColumn + 1 });
  return pieces;
}

/** @param rule - Rule in the original coordinates. @param splice - Worksheet axis change. @returns Its surviving coverage. */
export function relocateWorkbookValidationCoverage(rule: WorkbookValidationRule, splice: WorkbookAxisSplice): WorkbookRange[] {
  if (splice.copy) return mapWorkbookCopiedInsertionCoverage(rule.range, splice);
  let range = mapWorkbookRange(rule.range, splice);
  if (!range) return [];
  const { definition } = rule;
  // Rules reaching the last row are column presets. Deleting rows leaves the new tail ready for entry.
  if ((definition.type === "progress" || isWorkbookTextValidationType(definition.type)) && splice.axis === "row" && rule.range.endRow === workbookRows - 1) {
    range = { ...range, endRow: workbookRows - 1 };
  }
  return [range];
}
