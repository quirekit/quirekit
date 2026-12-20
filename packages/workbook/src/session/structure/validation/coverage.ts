import { workbookRows } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { isWorkbookTextValidationType } from "../../../data/validation/text";
import type { WorkbookValidationRule } from "../../../data/validation/types";
import { mapWorkbookCopiedInsertionCoverage } from "../../../structure/copy/coverage";
import { mapWorkbookRange } from "../../../structure/map";
import type { WorkbookAxisSplice } from "../../../structure/types";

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
