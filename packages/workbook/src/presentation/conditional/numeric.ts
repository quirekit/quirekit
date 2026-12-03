import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookCellResult } from "../../model/types";
import type { WorkbookConditionalDistribution, WorkbookConditionalFormat, WorkbookConditionalNumericBound } from "./types";

/** @param result - Cell projection. @returns A resolved value or spreadsheet error. */
export function checkedConditionalResult(result: WorkbookCellResult): Extract<WorkbookCellResult, { status: "value" | "error" }> {
  if (result.status === "value" || result.status === "error") return result;
  throw new WorkbookError("calculation-unavailable", "Wait for calculation before using conditional colors.");
}

/** @param result - Worksheet value. @returns Finite numerical input for a range statistic. */
export function workbookConditionalNumber(result: WorkbookCellResult): number | undefined {
  const cell = checkedConditionalResult(result);
  if (cell.status === "value" && typeof cell.value === "number" && Number.isFinite(cell.value)) return cell.value;
}

/** @param rule - Condition with disjoint worksheet ranges. @param read - Values at the current calculation checkpoint.
 * @returns Whole-rule results in authored range order, including hidden cells. */
export function* workbookConditionalResults(rule: WorkbookConditionalFormat, read: (address: WorkbookAddress) => WorkbookCellResult): Iterable<WorkbookCellResult> {
  for (const { sheetId, startRow, endRow, startColumn, endColumn } of rule.ranges) {
    for (let row = startRow; row <= endRow; row++) {
      for (let column = startColumn; column <= endColumn; column++) yield read({ sheetId, row, column });
    }
  }
}

/** @param rule - Complete conditional rule scope. @param read - Results at one calculation revision.
 * @param percentile - Whether ordered samples are needed. @returns Shared distribution if any finite numbers exist. */
export function workbookConditionalDistribution(rule: WorkbookConditionalFormat, read: (address: WorkbookAddress) => WorkbookCellResult,
  percentile: boolean): WorkbookConditionalDistribution | undefined {
  const samples: number[] = [];
  let minimum = Infinity, maximum = -Infinity;
  for (const result of workbookConditionalResults(rule, read)) {
    const value = workbookConditionalNumber(result);
    if (value === undefined) continue;
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
    if (percentile) samples.push(value);
  }
  if (minimum === Infinity) return;
  if (percentile) samples.sort((first, second) => first - second);
  return { minimum, maximum, samples };
}

/** @param definition - Authored value or statistical threshold. @param range - Values at the current revision.
 * @returns The threshold in worksheet number units. */
export function workbookConditionalThreshold(definition: WorkbookConditionalNumericBound, range: WorkbookConditionalDistribution | undefined): number {
  if (definition.type === "number") return definition.value;
  if (!range) return NaN;
  const fraction = definition.value / 100;
  if (definition.type === "percent") return range.minimum * (1 - fraction) + range.maximum * fraction;
  const point = (range.samples.length - 1) * fraction;
  const index = Math.floor(point), remainder = point - index;
  return range.samples[index]! * (1 - remainder) + range.samples[Math.ceil(point)]! * remainder;
}

/** @param value - Value to place. @param low - Lower endpoint. @param high - Upper endpoint.
 * @returns Clamped fraction of the interval, including intervals wider than a finite double. */
export function workbookConditionalProportion(value: number, low: number, high: number): number {
  if (value <= low) return 0;
  if (value >= high) return 1;
  const span = high - low;
  return Number.isFinite(span) ? (value - low) / span : (value / 2 - low / 2) / (high / 2 - low / 2);
}
