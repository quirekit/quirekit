import type { Element } from "@xmldom/xmldom";
import { workbookPivotLabelOperators, type WorkbookPivotLabelFilter, type WorkbookPivotLabelOperator } from "@quirekit/workbook";
import { decodeXlsxText, encodeXlsxText } from "../../../worksheet/text";
import { readXlsxPivotComparisons, readXlsxPivotFilterColumn, unsupportedXlsxPivotFilter } from "./comparison";

export const nativeCaptionTypes = new Map(workbookPivotLabelOperators.map(operator =>
  ["caption" + operator[0]!.toUpperCase() + operator.slice(1), operator]));

/** @param entry - Native pivotFilter. @param operator - Supported caption operation.
 * @returns Its operands after checking the equivalent native comparison nodes. */
export function readXlsxPivotCaptionFilter(entry: Element, operator: WorkbookPivotLabelOperator): WorkbookPivotLabelFilter {
  const first = entry.getAttribute("stringValue1"), second = entry.getAttribute("stringValue2");
  const range = operator === "between" || operator === "notBetween";
  if (first === null || range !== (second !== null)) throw unsupportedXlsxPivotFilter();
  const filter = { kind: "label" as const, operator, first: decodeXlsxText(first), ...(second !== null && { second: decodeXlsxText(second) }) };
  const expected = captionComparisons(filter);
  const comparisons = readXlsxPivotComparisons(readXlsxPivotFilterColumn(entry), operator === "between");
  if (comparisons.length !== expected.length || comparisons.some((value, index) =>
    value.operator !== expected[index]!.operator || value.val !== expected[index]!.val)) throw unsupportedXlsxPivotFilter();
  return filter;
}

/** @param filter - Native label rule. @returns Matching customFilter attributes. */
export function captionComparisons({ operator, first, second }: WorkbookPivotLabelFilter) {
  const val = encodeXlsxText(first);
  switch (operator) {
    case "between": return [{ operator: "greaterThanOrEqual", val }, { operator: "lessThanOrEqual", val: encodeXlsxText(second!) }];
    case "notBetween": return [{ operator: "lessThan", val }, { operator: "greaterThan", val: encodeXlsxText(second!) }];
    case "beginsWith": case "notBeginsWith": return [{ operator: operator === "beginsWith" ? "equal" : "notEqual", val: escapeWildcards(val) + "*" }];
    case "endsWith": case "notEndsWith": return [{ operator: operator === "endsWith" ? "equal" : "notEqual", val: "*" + escapeWildcards(val) }];
    case "contains": case "notContains": return [{ operator: operator === "contains" ? "equal" : "notEqual", val: "*" + escapeWildcards(val) + "*" }];
    case "equal": case "notEqual": return [{ operator, val: escapeWildcards(val) }];
    default: return [{ operator, val }];
  }
}

/** @param text - Native operand. @returns Literal text in an Excel wildcard comparison. */
function escapeWildcards(text: string): string { return text.replace(/[~*?]/gu, character => "~" + character); }
