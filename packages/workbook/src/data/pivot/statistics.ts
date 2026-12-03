import { WorkbookError } from "../../model/error";
import type { WorkbookPivotAggregate, WorkbookPivotValue } from "./types";

/** @returns Mutable statistics for the raw records in a single cross-tab cell. */
export function createWorkbookPivotStatistic() {
  return { count: 0, numbers: 0, sum: 0, min: Infinity, max: -Infinity, product: 1, mean: 0, squares: 0 };
}

type Statistic = ReturnType<typeof createWorkbookPivotStatistic>;

/** @param input - Original measure input. @param state - Accumulator for this intersection. */
export function addWorkbookPivotStatistic(input: WorkbookPivotValue, state: Statistic): void {
  if (input !== null) state.count++;
  if (typeof input !== "number") return;
  state.numbers++;
  state.sum += input;
  state.min = Math.min(state.min, input);
  state.max = Math.max(state.max, input);
  state.product = input === 0 ? 0 : state.product * input;
  // Update the centered sum of squares as records arrive to avoid subtracting large squared totals.
  const delta = input - state.mean;
  state.mean += delta / state.numbers;
  state.squares += delta * (input - state.mean);
}

/** @param state - Statistic from original records, when records matched. @param operation - Selected calculation.
 * @returns A worksheet number or an empty cell for an undefined statistic. */
export function summarizeWorkbookPivotStatistic(state: Statistic | undefined, operation: WorkbookPivotAggregate): number | null {
  if (!state) return null;
  const { count, numbers, sum, min, max, product, squares } = state;
  let value: number | null;
  switch (operation) {
    case "count": value = count; break;
    case "countNumbers": value = numbers; break;
    case "sum": value = sum; break;
    case "average": value = numbers ? sum / numbers : null; break;
    case "min": value = numbers ? min : 0; break;
    case "max": value = numbers ? max : 0; break;
    case "product": value = numbers ? product : 0; break;
    case "stdev": value = numbers > 1 ? Math.sqrt(Math.max(0, squares) / (numbers - 1)) : null; break;
    case "stdevp": value = numbers ? Math.sqrt(Math.max(0, squares) / numbers) : null; break;
    case "variance": value = numbers > 1 ? Math.max(0, squares) / (numbers - 1) : null; break;
    case "variancep": value = numbers ? Math.max(0, squares) / numbers : null; break;
  }
  if (value !== null && !Number.isFinite(value)) throw new WorkbookError("invalid-input", "透视表的汇总结果超出数值范围。");
  return value;
}
