import { WorkbookError } from "../../../model/error";
import { parseWorkbookRange, validateWorkbookRange, workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookAdvancedFilter, WorkbookAdvancedFilterOptions } from "./types";

/** @param range - List rectangle. @param options - Authored criteria reference and uniqueness flag.
 * @returns Stored settings in the same coordinate system as the list. */
export function workbookAdvancedFilterSettings(range: WorkbookRange, options: WorkbookAdvancedFilterOptions): WorkbookAdvancedFilter {
  return { ...(options.criteria !== undefined && { criteria: parseWorkbookRange(range.sheetId, options.criteria) }), uniqueOnly: options.uniqueOnly === true };
}

/** @param range - List including headings. @param settings - Criteria coordinates and record selection.
 * @returns Canonical settings after validating range ownership. */
export function copyWorkbookAdvancedFilter(range: WorkbookRange, settings: WorkbookAdvancedFilter): WorkbookAdvancedFilter {
  const { criteria, uniqueOnly } = settings;
  if (criteria) validateWorkbookRange(criteria);
  if (typeof uniqueOnly !== "boolean" || range.startRow === range.endRow || criteria && (criteria.sheetId !== range.sheetId
    || criteria.startRow === criteria.endRow || workbookRangesOverlap(range, criteria))) {
    throw new WorkbookError("invalid-input", "请选择同一工作表内分开的列表和条件区域，并为两者包含首行表头及数据行。");
  }
  return Object.freeze({ ...(criteria && { criteria: Object.freeze({ ...criteria }) }), uniqueOnly });
}
