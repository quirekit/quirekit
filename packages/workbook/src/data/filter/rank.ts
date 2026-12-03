import type { WorkbookCellResult } from "../../model/types";
import type { WorkbookRankFilterRule } from "../types";

/** @param result - Calculated or literal cell value. @returns A finite sortable number, when present. */
export function workbookRankNumber(result: WorkbookCellResult): number | undefined {
  return result.status === "value" && typeof result.value === "number" && Number.isFinite(result.value) ? result.value : undefined;
}

/** @param rule - Validated ranking criteria. @param numbers - Numeric cells in the unfiltered column, excluding its header.
 * @returns Inclusive cutoff, or undefined for a column without numbers. */
export function workbookRankCutoff(rule: WorkbookRankFilterRule, numbers: number[]): number | undefined {
  if (!numbers.length) return undefined;
  const count = rule.unit === "percent" ? Math.ceil(numbers.length * rule.count / 100) : rule.count;
  numbers.sort((left, right) => left - right);
  const limit = Math.max(1, Math.min(count, numbers.length));
  return numbers[rule.order === "top" ? numbers.length - limit : limit - 1];
}
