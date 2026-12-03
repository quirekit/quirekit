import type { WorkbookPivotAggregate, WorkbookPivotSubtotalAggregate } from "@quirekit/workbook";

/** SpreadsheetML uses different names for measure functions, field flags and subtotal items. */
export const nativePivotFunctions = {
  sum: { measure: "sum", flag: "sumSubtotal", item: "sum" },
  count: { measure: "count", flag: "countASubtotal", item: "countA" },
  countNumbers: { measure: "countNums", flag: "countSubtotal", item: "count" },
  average: { measure: "average", flag: "avgSubtotal", item: "avg" },
  min: { measure: "min", flag: "minSubtotal", item: "min" },
  max: { measure: "max", flag: "maxSubtotal", item: "max" },
  product: { measure: "product", flag: "productSubtotal", item: "product" },
  stdev: { measure: "stdDev", flag: "stdDevSubtotal", item: "stdDev" },
  stdevp: { measure: "stdDevp", flag: "stdDevPSubtotal", item: "stdDevP" },
  variance: { measure: "var", flag: "varSubtotal", item: "var" },
  variancep: { measure: "varp", flag: "varPSubtotal", item: "varP" }
} as const satisfies Record<WorkbookPivotAggregate, { measure: string; flag: string; item: string }>;

/** @param aggregate - Configured subtotal. @returns The matching native field or axis item type. */
export function nativePivotSubtotalType(aggregate: WorkbookPivotSubtotalAggregate): string {
  return aggregate === "automatic" ? "default" : nativePivotFunctions[aggregate].item;
}
