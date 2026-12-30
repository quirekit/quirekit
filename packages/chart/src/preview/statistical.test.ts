import { expect, test } from "vitest";
import { addChartStack, chartStackFraction, chartHeatColor, chartHeatmap, chartStockPrices } from "./statistical";

test("preserves closing dates and missing openings in three and four dimension prices", () => {
  const columns = [[15, null, 14], [8, 9, 10], [11, 10, 13]];
  expect(chartStockPrices(columns)).toEqual([[null, 11, 8, 15], null, [null, 13, 10, 14]]);
  expect(chartStockPrices([[12, 13, null], ...columns])).toEqual([[12, 11, 8, 15], null, [null, 13, 10, 14]]);
  expect(chartStockPrices(columns.slice(0, 2))).toBeNull();
});

test("leaves holes in sparse grids and uses the midpoint for a constant surface", () => {
  expect(chartHeatmap([[null, -3, NaN], [4]])).toEqual({ min: -3, max: 4, data: [[1, 0, -3], [0, 1, 4]] });
  expect(chartHeatColor(5, 5, 5)).toBe("#6f9bd5");
  expect(chartHeatmap([[]])).toEqual({ min: 0, max: 1, data: [] });
});

test("normalizes each side independently in each category", () => {
  const sums = addChartStack([4, 0], addChartStack([-3, null], addChartStack([-1, null])));
  expect(chartStackFraction(-3, 0, sums)).toBe(-0.75);
  expect(chartStackFraction(4, 0, sums)).toBe(1);
  expect(chartStackFraction(0, 1, sums)).toBe(0);
});
