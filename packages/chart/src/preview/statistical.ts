import type { ChartPreviewPlot } from "./types";

/**
 * Convert OOXML high/low/close and open/high/low/close caches without compacting dates.
 * @param columns - Ordered numeric series at their original point indexes.
 * @returns Prices aligned to closing dates, or null for an unsupported series layout.
 */
export function chartStockPrices(columns: readonly (readonly (number | null)[])[]):
  Extract<ChartPreviewPlot, { kind: "stock" }>["prices"] | null {
  if (columns.length !== 3 && columns.length !== 4) return null;
  const [high, low, close] = columns.slice(-3);
  const open = columns.length === 4 ? columns[0] : undefined;
  return close!.map((value, index) => {
    const lo = low![index], hi = high![index], start = open?.[index];
    if (lo == null || hi == null || value == null || ![lo, hi, value].every(Number.isFinite)) return null;
    return [start != null && Number.isFinite(start) ? start : null, value, lo, hi] as const;
  });
}

export const chartHeatPalette = ["#eef5ff", "#6f9bd5", "#18427b"] as const;

/**
 * @param rows - Value caches in bottom-to-top series order.
 * @returns Populated cells in category/series coordinates and their continuous domain.
 */
export function chartHeatmap(rows: readonly (readonly (number | null)[])[]) {
  let min = Infinity, max = -Infinity;
  const data: [number, number, number][] = [];
  rows.forEach((values, row) => values.forEach((value, column) => {
    if (value === null || !Number.isFinite(value)) return;
    min = Math.min(min, value);
    max = Math.max(max, value);
    data.push([column, row, value]);
  }));
  return data.length ? { min, max, data } : { min: 0, max: 1, data };
}

/**
 * @param value - Finite cached value.
 * @param min - Lowest plotted value.
 * @param max - Highest plotted value.
 * @returns Interpolated color for hosts without a continuous visual scale.
 */
export function chartHeatColor(value: number, min: number, max: number): string {
  const t = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) * 2 : 1;
  const left = t < 1 ? 0 : 1;
  const a = chartHeatPalette[left], b = chartHeatPalette[left + 1]!;
  return "#" + [1, 3, 5].map(offset => {
    const start = parseInt(a.slice(offset, offset + 2), 16);
    const end = parseInt(b.slice(offset, offset + 2), 16);
    return Math.round(start + (t - left) * (end - start)).toString(16).padStart(2, "0");
  }).join("");
}

/**
 * @param values - One series in a shared stack.
 * @param totals - Positive and negative magnitudes per category in that stack.
 * @returns The updated accumulators.
 */
export function addChartStack(values: readonly (number | null)[], totals: readonly [number[], number[]] = [[], []]) {
  values.forEach((value, index) => {
    if (value === null || !Number.isFinite(value)) return;
    const target = totals[value < 0 ? 1 : 0];
    target[index] = (target[index] ?? 0) + Math.abs(value);
  });
  return totals;
}

/**
 * @param value - Original signed point.
 * @param index - Source category position.
 * @param totals - Totals for one axis group.
 * @returns Signed share of the corresponding side of the zero baseline.
 */
export function chartStackFraction(value: number, index: number, totals: readonly [readonly number[], readonly number[]]): number {
  const total = totals[value < 0 ? 1 : 0][index];
  return total ? value / total : 0;
}
