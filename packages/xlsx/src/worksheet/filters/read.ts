import type { Element } from "@xmldom/xmldom";
import { workbookLiteralResult, copyWorkbookAutoFilter, parseWorkbookRange, type WorkbookAutoFilter, type WorkbookCell,
  type WorkbookCellResult, type WorkbookFilterColumn, type WorkbookFilterRule } from "@quirekit/workbook";
import { child, children, isTrue, readIndex } from "../../opc/xml";
import { decodeXlsxText } from "../text";
import { readXlsxFormulaCache } from "../formula/cache";
import { readXlsxColorFilter } from "./color";
import { readXlsxIconFilter } from "./icon";
import { readXlsxRelativeDateFilter } from "./relative-dates";
import { isEmptyXlsxFilterExtension, readXlsxFilterOperator, wpsFilterNamespace } from "./rules";
import type { XlsxFilterReadContext } from "./types";

/** @param worksheet - Native worksheet or table part. @param sheetId - Stable worksheet identity.
 * @param table - Whether button visibility and retained sort state belong to a source table preview.
 * @param context - Source calendar and style records.
 * @param managedSort - Whether this ordinary filter's sort state was fully decoded.
 * @returns Understood filter and range before classifying row visibility. */
export function readXlsxAutoFilter(worksheet: Element, sheetId: string, table: boolean, context: XlsxFilterReadContext, managedSort = false): WorkbookAutoFilter | undefined {
  const node = child(worksheet, "autoFilter");
  if (!node) return;
  const range = parseWorkbookRange(sheetId, node.getAttribute("ref") ?? "");
  const entries = children(node);
  const mode = node.getAttributeNS(wpsFilterNamespace, "filterBottomFollowUsedRange");
  const wpsFontFill = mode === "0";
  if (entries.some(entry => entry.localName !== "filterColumn" && !((table || managedSort) && entry.localName === "sortState")
    && !isEmptyXlsxFilterExtension(entry))) throw unsupported();
  const columns = entries.filter(entry => entry.localName === "filterColumn").flatMap(column => {
    const index = readIndex(column, "colId");
    if (index === undefined || !table && (isTrue(column.getAttribute("hiddenButton"))
      || ["0", "false"].includes(column.getAttribute("showButton") ?? ""))) throw unsupported();
    const criteria = children(column);
    if (!criteria.length) return [];
    const first = criteria[0]!;
    if (first.localName === "colorFilter" && criteria.length <= 2) {
      const rule = readXlsxColorFilter(first, criteria[1], context.differentials, context.resolveColor, wpsFontFill);
      if (rule) return [{ column: range.startColumn + index, rule }];
      throw unsupported();
    }
    if (first.localName === "iconFilter" || first.localName === "AlternateContent") {
      const rule = criteria.length <= 2 ? readXlsxIconFilter(first, criteria[1]) : undefined;
      if (rule) return [{ column: range.startColumn + index, rule }];
      throw unsupported();
    }
    if (criteria.length !== 1) throw unsupported();
    if (first.localName === "dynamicFilter") {
      const rule = readXlsxRelativeDateFilter(range.startColumn + index, first, context.dateSystem);
      if (rule) return [rule];
      throw unsupported();
    }
    return [readColumnRule(range.startColumn + index, first)];
  });
  const followUsedRows = !table && (mode === "0" || mode === "1") ? mode === "1" : undefined;
  return copyWorkbookAutoFilter({ range, columns, hiddenRows: [], followUsedRows });
}

/** @param column - Worksheet column. @param criteria - Native criteria node.
 * @returns Understood predicate with its saved numerical threshold when present. */
function readColumnRule(column: number, criteria: Element): WorkbookFilterColumn {
  if (criteria.localName !== "top10") return { column, rule: readRule(criteria) };
  const order = !criteria.hasAttribute("top") || isTrue(criteria.getAttribute("top")) ? "top" : "bottom";
  const unit = isTrue(criteria.getAttribute("percent")) ? "percent" : "items";
  const saved = criteria.getAttribute("filterVal");
  if (criteria.hasAttribute("filterVal") && !saved?.trim()) throw unsupported();
  const cutoff = saved?.trim() ? Number(saved) : undefined;
  return { column, rule: { kind: "rank", order, unit, count: Number(criteria.getAttribute("val")) },
    ...(cutoff !== undefined && { cutoff }) };
}

/** @param criteria - Column criteria element. @returns Equivalent native rule. */
function readRule(criteria: Element): WorkbookFilterRule {
  if (criteria.localName === "filters") {
    const members = children(criteria);
    const dates: string[] = [];
    const values: string[] = [];
    for (const node of members) {
      if (node.localName === "filter" && node.hasAttribute("val")) values.push(decodeXlsxText(node.getAttribute("val") ?? ""));
      else if (node.localName === "dateGroupItem") dates.push(readDateGroup(node));
      else throw unsupported();
    }
    if (dates.length && !["", "none", "gregorian", "gregorianUs"].includes(criteria.getAttribute("calendarType") ?? "")) throw unsupported();
    return { kind: "values", values: values.filter(value => value !== ""),
      blanks: isTrue(criteria.getAttribute("blank")) || values.includes(""), ...(dates.length && { dates }) };
  }
  if (criteria.localName === "customFilters") {
    return { kind: "custom", join: isTrue(criteria.getAttribute("and")) ? "all" : "any",
      conditions: children(criteria).map(node => {
        const operator = readXlsxFilterOperator(node.getAttribute("operator"));
        if (node.localName !== "customFilter" || !node.hasAttribute("val") || !operator) throw unsupported();
        return { operator, value: decodeXlsxText(node.getAttribute("val") ?? "") };
      }) };
  }
  throw unsupported();
}

/** @param node - Native dateGroupItem. @returns Gregorian calendar prefix at its declared depth. */
function readDateGroup(node: Element): string {
  const level = node.getAttribute("dateTimeGrouping");
  if (level !== "year" && level !== "month" && level !== "day") throw unsupported();
  const year = readIndex(node, "year");
  const month = level !== "year" ? readIndex(node, "month") : undefined;
  const day = level === "day" ? readIndex(node, "day") : undefined;
  if (year === undefined || level !== "year" && month === undefined || level === "day" && day === undefined) throw unsupported();
  return [year, month, day].filter(value => value !== undefined).map(value => String(value).padStart(2, "0")).join("-");
}

/** @returns File diagnostic for criteria that require more SpreadsheetML support. */
function unsupported(): Error { return new Error("原生筛选包含未支持的列条件或按钮设置。"); }

/** @param cell - Native cell record. @param input - Its previously decoded input. @param strings - Shared literal strings.
 * @param dateSystem - Source worksheet calendar. @returns Cached or literal result for reconstructing the source row visibility. */
export function readXlsxFilterResult(cell: Element, input: WorkbookCell | null, strings: readonly { readonly value: string }[],
  dateSystem: XlsxFilterReadContext["dateSystem"]): WorkbookCellResult {
  return input?.kind === "formula" ? readXlsxFormulaCache(cell, strings, dateSystem) : workbookLiteralResult(input);
}
