import type { WorkbookCellResult, WorkbookRange } from "../../model/types";
import type { WorkbookDateFilterWindow, WorkbookFilterColumn, WorkbookFilterColorSource, WorkbookFilterRule } from "../types";
import type { WorkbookConditionalIconIdentity } from "../../presentation/conditional/types";
import { workbookIconKey } from "../icons";
import { workbookFilterColors } from "./color";
import { workbookFilterDateSerial, workbookFilterDay } from "./dates";
import { workbookRankNumber } from "./rank";
import { workbookFilterValue } from "./rules";

/** @param range - A header and data rows. @param columns - Applied column rules. @param read - Cell results at a stable revision.
 * @param dateSystem - Calendar epoch. @param format - Effective number format, needed only by calendar predicates.
 * @param paint - Optional resolved fill and font colors at each data cell.
 * @param icon - Effective glyph of the candidate cell, or null for no glyph.
 * @returns Absolute row numbers which fail at least one filter condition. */
export function evaluateWorkbookFilter(
  range: WorkbookRange, columns: readonly WorkbookFilterColumn[], read: (row: number, column: number) => WorkbookCellResult,
  dateSystem: "1900" | "1904", format: (row: number, column: number) => string | undefined,
  paint?: (row: number, column: number, source: WorkbookFilterColorSource) => string | null | undefined,
  icon?: (row: number, column: number) => WorkbookConditionalIconIdentity | null
): number[] {
  if (!columns.length) return [];
  const matches = compileWorkbookRowFilter(columns, dateSystem);
  const hidden = [];
  for (let row = range.startRow + 1; row <= range.endRow; row++) {
    if (!matches(column => read(row, column), column => format(row, column), (column, source) => paint?.(row, column, source), icon && (column => icon(row, column)))) hidden.push(row);
  }
  return hidden;
}

/** @param columns - Applied native worksheet rules. @param dateSystem - Calendar epoch.
 * @returns A predicate using the values and effective formats of one logical row. */
export function compileWorkbookRowFilter(columns: readonly WorkbookFilterColumn[], dateSystem: "1900" | "1904" = "1900") {
  const tests = columns.map(({ column, rule, cutoff, dateWindow }) => {
    if (rule.kind === "color") return { column, color: { source: rule.source,
      included: new Set(workbookFilterColors(rule).map(normalizePaint)) } };
    if (rule.kind === "icon") return { column, icons: new Set(rule.icons.map(workbookIconKey)) };
    return { column, match: buildMatcher(rule, cutoff, dateSystem, dateWindow) };
  });
  return (read: (column: number) => WorkbookCellResult, format?: (column: number) => string | undefined,
    paint?: (column: number, source: WorkbookFilterColorSource) => string | null | undefined,
    icon?: (column: number) => WorkbookConditionalIconIdentity | null): boolean =>
    tests.every(({ column, color, icons, match }) => {
      if (color) return color.included.has(normalizePaint(paint?.(column, color.source)));
      if (icons) {
        const actual = icon?.(column);
        return actual !== undefined && icons.has(workbookIconKey(actual));
      }
      return match!(read(column), () => format?.(column));
    });
}

/** @param paint - Comparable color, explicit no fill, or unavailable. @returns A case-independent comparison key. */
function normalizePaint(paint: string | null | undefined): string | null | undefined {
  return typeof paint === "string" ? paint.toUpperCase() : paint;
}

/** @param rule - A value-based condition. @param cutoff - Applied ranking boundary.
 * @param dateSystem - Calendar epoch. @param dateWindow - Date bounds at the last application.
 * @returns Comparison with lazy access to the number format. */
function buildMatcher(rule: Exclude<WorkbookFilterRule, { kind: "color" | "icon" }>, cutoff: number | undefined, dateSystem: "1900" | "1904",
  dateWindow?: WorkbookDateFilterWindow):
  (result: WorkbookCellResult, format: () => string | undefined) => boolean {
  if (rule.kind === "rank") {
    return result => {
      const value = workbookRankNumber(result);
      return cutoff !== undefined && value !== undefined && (rule.order === "top" ? value >= cutoff : value <= cutoff);
    };
  }
  if (rule.kind === "relativeDate") {
    if (!dateWindow) return () => true;
    return (result, format) => {
      const day = workbookFilterDateSerial(result, format(), dateSystem);
      return day !== null && day >= dateWindow.start && day < dateWindow.end;
    };
  }
  if (rule.kind === "values") {
    const included = new Set(rule.values.map(value => value.toUpperCase()));
    const dates = new Set(rule.dates);
    return (result, format) => {
      const text = workbookFilterValue(result);
      if (text === null) return rule.blanks;
      if (included.has(text.toUpperCase())) return true;
      if (!dates.size || result.status !== "value" || typeof result.value !== "number") return false;
      const day = workbookFilterDay(result, format(), dateSystem);
      return day !== null && (dates.has(day) || dates.has(day.slice(0, 7)) || dates.has(day.slice(0, 4)));
    };
  }
  const tests = rule.conditions.map(({ operator, value }) => {
    const text = value.toUpperCase();
    const numeric = value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : undefined;
    return (result: WorkbookCellResult) => {
      const input = workbookFilterValue(result)?.toUpperCase() ?? "";
      const number = result.status === "value" && typeof result.value === "number" ? result.value : undefined;
      const bothNumeric = number !== undefined && numeric !== undefined;
      const order = bothNumeric ? number - numeric : input === text ? 0 : input < text ? -1 : 1;
      const comparable = input !== "" && (numeric === undefined || bothNumeric);
      const equals = bothNumeric ? order === 0 : workbookFilterPattern(text, input);
      switch (operator) {
        case "eq": return equals;
        case "ne": return !equals;
        case "gt": return comparable && order > 0;
        case "gte": return comparable && order >= 0;
        case "lt": return comparable && order < 0;
        case "lte": return comparable && order <= 0;
      }
    };
  });
  return result => rule.join === "all" ? tests.every(test => test(result)) : tests.some(test => test(result));
}

/** @param pattern - Excel-style pattern using *, ?, and ~ escapes. @param value - Folded text. @returns Whole-value match. */
function workbookFilterPattern(pattern: string, value: string): boolean {
  let p = 0, v = 0, star = -1, retry = 0;
  while (v < value.length) {
    const token = pattern[p];
    const escaped = token === "~" && ["~", "*", "?"].includes(pattern[p + 1] ?? "");
    if (token === "*") { star = p++; retry = v; }
    else if (escaped ? pattern[p + 1] === value[v] : token === "?" || token === value[v]) { p += escaped ? 2 : 1; v++; }
    else if (star >= 0) { p = star + 1; v = ++retry; }
    else return false;
  }
  while (pattern[p] === "*") p++;
  return p === pattern.length;
}
