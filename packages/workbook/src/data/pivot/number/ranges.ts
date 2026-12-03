import { WorkbookError } from "../../../model/error";
import { maximumWorkbookPivotCells } from "../cache";

/** @param value - A finite worksheet number. @returns The coefficient and exponent of its round-trippable decimal spelling. */
function decimalParts(value: number): readonly [bigint, number] {
  const [mantissa, scientific = "0"] = String(value).split("e");
  const [whole, fractional = ""] = mantissa!.split(".");
  return [BigInt(whole! + fractional), Number(scientific) - fractional.length];
}

/** @param start - Inclusive lower value. @param end - Inclusive upper value. @param interval - Positive bucket width.
 * @param limit - Remaining allowance for native group members including both outliers.
 * @returns A scaled range whose interval count is independent of floating-point division. */
function scalePivotNumberRange(start: number, end: number, interval: number, limit: number) {
  if (![start, end, interval].every(Number.isFinite) || !(start < end && interval > 0)) {
    throw new WorkbookError("invalid-input", "数值分组需要起点小于终点，并使用大于零的步长。");
  }
  const parts = [start, end, interval].map(decimalParts);
  const exponent = Math.min(...parts.map(([, power]) => power));
  const [first, last, step] = parts.map(([coefficient, power]) => coefficient * 10n ** BigInt(power - exponent));
  const count = (last! - first! + step! - 1n) / step!;
  if (count + 2n > BigInt(limit)) throw new WorkbookError("resource-limit", "数值分组的区间太多，请增加步长或缩小范围。");
  return { first: first!, step: step!, exponent, count: Number(count) };
}

/** @param start - Inclusive lower value. @param end - Inclusive upper value. @param interval - Group width.
 * @returns The required cache item count including the outlier buckets. */
export function workbookPivotNumberItemCount(start: number, end: number, interval: number): number {
  return scalePivotNumberRange(start, end, interval, maximumWorkbookPivotCells).count + 2;
}

/** @param start - Lower boundary. @param end - Upper boundary. @param interval - Group width.
 * @param limit - Remaining allowance for native bucket labels. @returns Increasing numeric boundaries, including the two endpoints. */
export function workbookPivotNumberBoundaries(start: number, end: number, interval: number, limit: number): readonly number[] {
  const { first, step, exponent, count } = scalePivotNumberRange(start, end, interval, limit);
  const edges = [start];
  // Convert decimal edges once, so records can compare in native numeric space without accumulating decimal error.
  for (let index = 1; index < count; index++) {
    const edge = Number(`${first + BigInt(index) * step}e${exponent}`);
    if (edge <= edges[index - 1]! || edge >= end) {
      throw new WorkbookError("invalid-input", "步长小于当前数值可表示的精度，请增加步长。");
    }
    edges.push(edge);
  }
  edges.push(end);
  return edges;
}

/** @param value - Cached numeric scalar. @param edges - Increasing interval endpoints.
 * @returns The corresponding native group item ordinal, including both outliers. */
export function workbookPivotNumberMember(value: number, edges: readonly number[]): number {
  if (value < edges[0]!) return 0;
  if (value > edges.at(-1)!) return edges.length;
  let low = 1, high = edges.length - 1;
  // Intermediate boundaries are the lower edge of the following group. The last edge belongs to the last group.
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (value >= edges[middle]!) low = middle + 1;
    else high = middle;
  }
  return low;
}
