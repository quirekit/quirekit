import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../../opc/shape";
import { child, readIndex } from "../../../opc/xml";
import { pivotChild, pivotMembers } from "../../xml";
import { readXlsxPivotFlag } from "../extension";
import type { XlsxPivotComparison } from "./types";

/** @returns The reason for retaining the original native definition. */
export function unsupportedXlsxPivotFilter(): Error { return new Error("数据透视表含未支持的行列字段筛选。"); }

/** @param entry - Native pivot filter entry. @returns Its comparison or rank container. */
export function readXlsxPivotFilterColumn(entry: Element): Element {
  const area = child(entry, "autoFilter");
  const column = area && child(area, "filterColumn");
  if (!area || !column || !hasKnownChildren(entry, ["autoFilter"])
    || !hasKnownAttributes(area, ["ref"]) || area.getAttribute("ref") !== "A1"
    || !hasKnownChildren(area, ["filterColumn"]) || !hasKnownAttributes(column, ["colId"]) || readIndex(column, "colId") !== 0) {
    throw unsupportedXlsxPivotFilter();
  }
  return column;
}

/** @param column - Native filter column. @param all - Whether all comparisons must match.
 * @returns Ordered native operators and operands. */
export function readXlsxPivotComparisons(column: Element, all: boolean): readonly XlsxPivotComparison[] {
  const conditions = child(column, "customFilters");
  if (!conditions || !hasKnownChildren(column, ["customFilters"]) || !hasKnownAttributes(conditions, ["and"])
    || (readXlsxPivotFlag(conditions, "and") === true) !== all) throw unsupportedXlsxPivotFilter();
  return pivotMembers(conditions, "customFilter").map(value => {
    const val = value.getAttribute("val");
    if (val === null || !hasKnownAttributes(value, ["operator", "val"]) || !hasKnownChildren(value, [])) throw unsupportedXlsxPivotFilter();
    return { operator: value.getAttribute("operator") || "equal", val };
  });
}

/** @param entry - Pivot filter entry. @returns Its new filter column. */
export function writeXlsxPivotFilterColumn(entry: Element): Element {
  return pivotChild(pivotChild(entry, "autoFilter", { ref: "A1" }), "filterColumn", { colId: 0 });
}

/** @param column - Filter column. @param comparisons - Its native criteria. @param all - Whether to combine bounds with AND. */
export function writeXlsxPivotComparisons(column: Element, comparisons: readonly XlsxPivotComparison[], all: boolean): void {
  const conditions = pivotChild(column, "customFilters", { and: all || undefined });
  for (const { operator, val } of comparisons) {
    pivotChild(conditions, "customFilter", { operator: operator === "equal" ? undefined : operator, val });
  }
}
