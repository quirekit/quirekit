import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookCellResult, WorkbookValue } from "../../model/types";
import { checkedConditionalResult, workbookConditionalNumber, workbookConditionalResults } from "./numeric";
import type { WorkbookConditionalFormat, WorkbookConditionalPredicate, WorkbookConditionalPreviewMatches } from "./types";

/** @param condition - Authored numerical comparison. @param result - Resolved typed cell.
 * @returns The condition's truth value, preserving the renderer's distinction between blanks, errors and text. */
function compareNumber(condition: Extract<WorkbookConditionalPredicate, { kind: "number" }>, result: WorkbookCellResult): boolean {
  const cell = checkedConditionalResult(result);
  if (cell.status === "error") return false;
  const value = cell.value ?? 0;
  const { operator, first, second } = condition;
  if (typeof value !== "number") return operator === "notEqual" || operator === "notBetween"
    || operator === "greaterThan" || operator === "greaterThanOrEqual";
  switch (operator) {
    case "equal": return Math.abs(value - first) < Number.EPSILON;
    case "notEqual": return Math.abs(value - first) >= Number.EPSILON;
    case "greaterThan": return value > first;
    case "greaterThanOrEqual": return value >= first;
    case "lessThan": return value < first;
    case "lessThanOrEqual": return value <= first;
    case "between": return value >= first && value <= second!;
    case "notBetween": return value < first || value > second!;
  }
}

/** @param result - Worksheet value. @returns Case-insensitive key for nonblank repeated values. */
function repeatedKey(result: WorkbookCellResult): WorkbookValue | null {
  const cell = checkedConditionalResult(result);
  const value = cell.status === "value" ? cell.value : cell.code;
  if (typeof value === "boolean") return String(value);
  return typeof value === "string" ? value.trim() ? value.toLowerCase() : null : value;
}

/** @param rule - Rule to evaluate, in the current worksheet space. @param read - Literal or calculated values.
 * @param formulaMatches - Formula rule matches produced for the same workbook and ranges.
 * @returns A predicate for addresses within this rule's geometry. */
export function compileWorkbookConditionalMatcher(rule: WorkbookConditionalFormat, read: (address: WorkbookAddress) => WorkbookCellResult,
  formulaMatches: () => WorkbookConditionalPreviewMatches | undefined): (address: WorkbookAddress) => boolean {
  const { predicate } = rule;
  if (predicate.kind === "formula" || predicate.kind === "text") {
    const matches = formulaMatches();
    if (!matches) throw new WorkbookError("calculation-unavailable", "Calculate the current conditional formula before using its colors.");
    // The calculator supplies offsets from the first row-major rectangle, independent of the formula's authored anchor.
    const first = rule.ranges.reduce((left, right) => right.startRow < left.startRow
      || right.startRow === left.startRow && right.startColumn < left.startColumn ? right : left);
    return ({ row, column }) => matches[row - first.startRow]?.[column - first.startColumn] === true;
  }
  if (predicate.kind === "number") return cell => compareNumber(predicate, read(cell));
  if (predicate.kind === "duplicate" || predicate.kind === "unique") {
    const frequencies = new Map<WorkbookValue, number>();
    for (const result of workbookConditionalResults(rule, read)) {
      const key = repeatedKey(result);
      if (key !== null) frequencies.set(key, (frequencies.get(key) ?? 0) + 1);
    }
    const unique = predicate.kind === "unique";
    return cell => {
      const key = repeatedKey(read(cell));
      const count = key === null ? 0 : frequencies.get(key) ?? 0;
      return unique ? count === 1 : count > 1;
    };
  }
  if (predicate.kind === "dataBar" || predicate.kind === "colorScale" || predicate.kind === "iconSet") return () => false;
  const numbers: number[] = [];
  for (const result of workbookConditionalResults(rule, read)) {
    const value = workbookConditionalNumber(result);
    if (value !== undefined) numbers.push(value);
  }
  if (!numbers.length) return () => false;
  if (predicate.kind === "rank") {
    numbers.sort((left, right) => left - right);
    // Conditional highlighting shares the renderer's whole-item cutoff and keeps ties.
    const items = predicate.percent ? Math.floor(numbers.length * (predicate.count / 100)) : predicate.count;
    const count = Math.max(1, Math.min(items, numbers.length));
    const cutoff = numbers[predicate.bottom ? count - 1 : numbers.length - count]!;
    return cell => {
      const value = workbookConditionalNumber(read(cell));
      return value !== undefined && (predicate.bottom ? value <= cutoff : value >= cutoff);
    };
  }
  if (predicate.kind !== "average") return () => false;
  const average = numbers.reduce((total, value) => total + value, 0) / numbers.length;
  return cell => {
    const value = workbookConditionalNumber(read(cell));
    if (value === undefined) return false;
    return value === average ? predicate.inclusive : predicate.below ? value < average : value > average;
  };
}
