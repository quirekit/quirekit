import type { Element } from "@xmldom/xmldom";
import { workbookPivotValueOperators, type WorkbookPivotMeasureFilter, type WorkbookPivotRankFilter,
  type WorkbookPivotValueFilter, type WorkbookPivotValueOperator } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../../opc/shape";
import { child } from "../../../opc/xml";
import { pivotChild } from "../../xml";
import { readXlsxPivotFlag } from "../extension";
import { readXlsxPivotComparisons, unsupportedXlsxPivotFilter, writeXlsxPivotComparisons } from "./comparison";

const rankTypes = { items: "count", percent: "percent", sum: "sum" } as const;
const nativeValueTypes = new Map(workbookPivotValueOperators.map(operator => [valueType(operator), operator]));
const nativeRankTypes = new Map<string, WorkbookPivotRankFilter["unit"]>(Object.entries(rankTypes).map(([unit, native]) => [native, unit as WorkbookPivotRankFilter["unit"]]));

/** @param operator - Numeric comparison. @returns Its native filter type name. */
function valueType(operator: WorkbookPivotValueOperator): string {
  return "value" + operator[0]!.toUpperCase() + operator.slice(1);
}

/** @param type - Native filter type. @returns Whether this type defines a value or rank condition. */
export function isXlsxPivotMeasureFilter(type: string): boolean {
  return nativeValueTypes.has(type) || nativeRankTypes.has(type);
}

/** @param value - Native numeric filter operand. @returns A finite number. */
function numberOperand(value: string | null): number {
  if (value !== null && /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/u.test(value)) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  throw unsupportedXlsxPivotFilter();
}

/** @param filter - Numeric comparison. @returns Native comparison nodes in bound order. */
function valueComparisons({ operator, first, second }: WorkbookPivotValueFilter) {
  const val = String(first);
  if (operator === "between") return [{ operator: "greaterThanOrEqual", val }, { operator: "lessThanOrEqual", val: String(second) }];
  if (operator === "notBetween") return [{ operator: "lessThan", val }, { operator: "greaterThan", val: String(second) }];
  return [{ operator, val }];
}

/** @param column - The native filter column. @param type - Recognized filter type.
 * @param measure - Its data-field slot. @returns The editable numeric rule. */
export function readXlsxPivotMeasureFilter(column: Element, type: string, measure: number): WorkbookPivotMeasureFilter {
  const operator = nativeValueTypes.get(type);
  if (operator) {
    const range = operator === "between" || operator === "notBetween";
    const comparisons = readXlsxPivotComparisons(column, operator === "between");
    if (comparisons.length !== (range ? 2 : 1)) throw unsupportedXlsxPivotFilter();
    const filter = {
      kind: "value" as const, operator, measure, first: numberOperand(comparisons[0]!.val),
      ...(range && { second: numberOperand(comparisons[1]!.val) })
    };
    if (valueComparisons(filter).some((expected, index) => expected.operator !== comparisons[index]!.operator)) throw unsupportedXlsxPivotFilter();
    return filter;
  }
  const unit = nativeRankTypes.get(type);
  const rank = child(column, "top10");
  if (!unit || !rank || !hasKnownChildren(column, ["top10"]) || !hasKnownChildren(rank, [])
    || !hasKnownAttributes(rank, ["top", "percent", "val", "filterVal"])
    || (readXlsxPivotFlag(rank, "percent") === true) !== (unit === "percent")) throw unsupportedXlsxPivotFilter();
  if (rank.hasAttribute("filterVal")) numberOperand(rank.getAttribute("filterVal"));
  const count = numberOperand(rank.getAttribute("val"));
  return { kind: "rank", unit, order: readXlsxPivotFlag(rank, "top") === false ? "bottom" : "top", count, measure };
}

/** @param filter - Numeric rule. @returns Its standard pivot filter type name. */
export function xlsxPivotMeasureFilterType(filter: WorkbookPivotMeasureFilter): string {
  return filter.kind === "value" ? valueType(filter.operator) : rankTypes[filter.unit];
}

/** @param column - Native filter column. @param filter - Numeric rule stored in it. */
export function writeXlsxPivotMeasureFilter(column: Element, filter: WorkbookPivotMeasureFilter): void {
  if (filter.kind === "value") {
    writeXlsxPivotComparisons(column, valueComparisons(filter), filter.operator === "between");
    return;
  }
  pivotChild(column, "top10", { val: filter.count, filterVal: filter.count,
    top: filter.order === "bottom" ? false : undefined, percent: filter.unit === "percent" || undefined });
}
