import { copyWorkbookLocalPredicate } from "../../formula/predicate";
import { formatWorkbookColumn } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookConditionalText } from "./types";

/** @param predicate - Text condition. @param anchor - Its first authored region.
 * @returns A native predicate at the upper-left cell, ready for relative evaluation. */
export function workbookConditionalTextFormula(predicate: WorkbookConditionalText, anchor: WorkbookRange): string {
  const { operator, operand } = predicate;
  const cell = formatWorkbookColumn(anchor.startColumn) + (anchor.startRow + 1);
  const text = operand.kind === "literal" ? '"' + operand.value.replaceAll('"', '""') + '"' : operand.formula.slice(1);
  if (operator === "contains" || operator === "notContains") {
    const missing = `ISERROR(SEARCH(${text},${cell}))`;
    return operator === "contains" ? `=NOT(${missing})` : "=" + missing;
  }
  const adjacent = operator === "beginsWith" ? "LEFT" : "RIGHT";
  // Parenthesize a computed operand so its operators cannot capture the generated comparison.
  const comparison = operand.kind === "formula" ? "(" + text + ")" : text;
  return `=${adjacent}(${cell},LEN(${text}))=${comparison}`;
}

/** @param predicate - Shape-checked text condition. @param anchor - First authored region.
 * @returns Detached text operands that can be evaluated and saved as worksheet formulas. */
export function copyWorkbookConditionalText(predicate: WorkbookConditionalText, anchor: WorkbookRange): WorkbookConditionalText {
  const { operand } = predicate;
  const copied = { ...predicate, operand: Object.freeze(operand.kind === "formula"
    ? { kind: "formula" as const, formula: copyWorkbookLocalPredicate(operand.formula) } : { kind: "literal" as const, value: operand.value }) };
  copyWorkbookLocalPredicate(workbookConditionalTextFormula(copied, anchor));
  return copied;
}
