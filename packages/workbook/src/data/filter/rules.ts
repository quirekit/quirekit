import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRows } from "../../model/range";
import type { WorkbookCellResult } from "../../model/types";
import { mapWorkbookAxisPosition, mapWorkbookRange } from "../../structure/map";
import type { WorkbookAxisSplice } from "../../structure/types";
import type { WorkbookAutoFilter, WorkbookFilterRule, WorkbookFilterSummary } from "../types";
import { copyWorkbookIconFilterRule } from "../icons";
import { copyWorkbookColorFilterRule } from "./color";
import { isWorkbookFilterDateGroup } from "./dates";
import { isWorkbookDateFilterWindow, isWorkbookRelativeDatePreset } from "./relative-dates";
import { copyWorkbookAdvancedFilter } from "./advanced/settings";

/** @param filter - Published or staged filter. @returns Its bounded public summary. */
export function describeWorkbookAutoFilter(filter: WorkbookAutoFilter): WorkbookFilterSummary {
  const { range, followUsedRows, advanced, columns, hiddenRows } = filter;
  return Object.freeze({ range, ...(followUsedRows !== undefined && { followUsedRows }), ...(advanced && { advanced }),
    filteredColumns: columns.length, hiddenRows: hiddenRows.length });
}

/** @param filter - Optional visible filter. @returns Whether a worksheet or table has applied conditions. */
export function hasWorkbookFilterConditions(filter: WorkbookAutoFilter | null | undefined): filter is WorkbookAutoFilter {
  return Boolean(filter?.advanced || filter?.columns.length);
}

/** @param result - Committed cell result. @returns Native filter value, or null for blank. */
export function workbookFilterValue(result: WorkbookCellResult): string | null {
  if (result.status === "error") return result.code;
  if (result.status !== "value" || result.value === null || result.value === "") return null;
  return typeof result.value === "boolean" ? result.value ? "TRUE" : "FALSE" : String(result.value);
}

/** @param left - Canonical filter. @param right - Proposed filter. @returns Whether criteria and visibility agree. */
export function sameWorkbookAutoFilter(left: WorkbookAutoFilter | null | undefined, right: WorkbookAutoFilter | null | undefined): boolean {
  if (left === right || !left && !right) return true;
  return Boolean(left && right && left.range.endRow === right.range.endRow && JSON.stringify(left) === JSON.stringify(right));
}

/** @param filter - Checkpoint or draft filter. @param sheetId - Owner of the filter. @returns Validated immutable filter. */
export function copyWorkbookAutoFilter(filter: WorkbookAutoFilter, sheetId = filter.range.sheetId): WorkbookAutoFilter {
  const { range, columns, hiddenRows, followUsedRows, advanced } = filter;
  validateWorkbookRange(range);
  if (sheetId !== range.sheetId
    || (followUsedRows !== undefined && typeof followUsedRows !== "boolean")
    || advanced && (followUsedRows !== undefined || columns.length > 0)
    || new Set(columns.map(item => item.column)).size !== columns.length
    || columns.some(({ column }) => !Number.isInteger(column) || column < range.startColumn || column > range.endColumn)
    || hiddenRows.some((row, index) => !Number.isInteger(row) || row <= range.startRow || row > range.endRow
      || index > 0 && hiddenRows[index - 1]! >= row) || !advanced && !columns.length && hiddenRows.length > 0) {
    throw new WorkbookError("invalid-input", "A worksheet filter needs one header row, distinct columns within the range, and valid hidden rows.");
  }
  return Object.freeze({ range: Object.freeze({ ...range }), ...(followUsedRows !== undefined && { followUsedRows }),
    ...(advanced && { advanced: copyWorkbookAdvancedFilter(range, advanced) }), hiddenRows: Object.freeze([...hiddenRows]),
    columns: Object.freeze(columns.map(({ column, rule, cutoff, dateWindow }) => {
      if (cutoff !== undefined && (rule.kind !== "rank" || !Number.isFinite(cutoff))) {
        throw new WorkbookError("invalid-input", "Only rank filters can have a finite cutoff.");
      }
      if (dateWindow !== undefined && (rule.kind !== "relativeDate" || !isWorkbookDateFilterWindow(dateWindow))) {
        throw new WorkbookError("invalid-input", "Only relative date filters can have a valid applied date window.");
      }
      return Object.freeze({ column, rule: copyRule(rule), ...(cutoff !== undefined && { cutoff }),
        ...(dateWindow && { dateWindow: Object.freeze({ start: dateWindow.start, end: dateWindow.end }) }) });
    })) });
}

/** @param rule - One column's native criteria. @returns Valid detached rules. */
function copyRule(rule: WorkbookFilterRule): WorkbookFilterRule {
  if (rule.kind === "values") {
    const dates = rule.dates ?? [];
    if (rule.values.length + dates.length > 10_000 || (!rule.blanks && !rule.values.length && !dates.length)
      || rule.values.some(value => typeof value !== "string" || value === "")
      || dates.some(group => typeof group !== "string" || !isWorkbookFilterDateGroup(group))) {
      throw new WorkbookError("invalid-input", "Select valid calendar groups, nonempty values or blanks. Use at most 10,000 groups and values.");
    }
    return Object.freeze({ kind: rule.kind, values: Object.freeze([...new Set(rule.values)]), blanks: rule.blanks,
      ...(dates.length && { dates: Object.freeze([...new Set(dates)].sort()) }) });
  }
  if (rule.kind === "rank") {
    if (!["top", "bottom"].includes(rule.order) || !["items", "percent"].includes(rule.unit)
      || !Number.isFinite(rule.count) || rule.count <= 0 || (rule.unit === "items"
        ? !Number.isInteger(rule.count) || rule.count > workbookRows : rule.count > 100)) {
      throw new WorkbookError("invalid-input", "Choose a positive whole item count within the worksheet or a percentage up to 100.");
    }
    return Object.freeze({ kind: rule.kind, order: rule.order, unit: rule.unit, count: rule.count });
  }
  if (rule.kind === "color") return copyWorkbookColorFilterRule(rule);
  if (rule.kind === "icon") return copyWorkbookIconFilterRule(rule);
  if (rule.kind === "relativeDate") {
    if (!isWorkbookRelativeDatePreset(rule.preset)) throw new WorkbookError("invalid-input", "Choose a supported relative date preset.");
    return Object.freeze({ kind: rule.kind, preset: rule.preset });
  }
  if (rule.kind !== "custom" || !["all", "any"].includes(rule.join) || rule.conditions.length < 1 || rule.conditions.length > 2
    || rule.conditions.some(({ operator, value }) => !["eq", "ne", "gt", "gte", "lt", "lte"].includes(operator)
      || typeof value !== "string" || value.length > 255)) {
    throw new WorkbookError("invalid-input", "Use one or two supported comparisons with operands up to 255 characters.");
  }
  return Object.freeze({ kind: rule.kind, join: rule.join, conditions: Object.freeze(rule.conditions.map(item => Object.freeze({ ...item }))) });
}

/** @param filter - Existing filter. @param splice - Row or column edit. @returns Filter in remapped coordinates, when its header survives. */
export function relocateWorkbookAutoFilter(filter: WorkbookAutoFilter, splice: WorkbookAxisSplice): WorkbookAutoFilter | null {
  if (filter.range.sheetId !== splice.sheetId) return filter;
  const range = mapWorkbookRange(filter.range, splice);
  if (range === null || range.startRow === range.endRow
    || splice.axis === "row" && mapWorkbookAxisPosition(filter.range.startRow, splice) === null) return null;
  const criteria = filter.advanced?.criteria;
  const nextCriteria = criteria ? mapWorkbookRange(criteria, splice) : undefined;
  if (criteria && (!nextCriteria || nextCriteria.startRow === nextCriteria.endRow
    || splice.axis === "row" && mapWorkbookAxisPosition(criteria.startRow, splice) === null)) return null;
  const columns = splice.axis === "column" ? filter.columns.flatMap(item => {
    const column = mapWorkbookAxisPosition(item.column, splice);
    return column === null ? [] : [{ ...item, column }];
  }) : filter.columns;
  const hiddenRows = !filter.advanced && !columns.length ? [] : splice.axis === "row" ? filter.hiddenRows.flatMap(row => {
    const moved = mapWorkbookAxisPosition(row, splice);
    return moved === null ? [] : [moved];
  }) : filter.hiddenRows;
  return copyWorkbookAutoFilter({ ...filter, range, columns, hiddenRows,
    ...(filter.advanced && { advanced: { ...filter.advanced, criteria: nextCriteria ?? undefined } }) });
}
