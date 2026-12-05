import { WorkbookError } from "../../../model/error";

/** @param observations - Timeline and numeric amount for each historical point. @param cycle - Observations per cycle.
 * @returns Seasonal group means and regression diagnostics for the editable worksheet. */
export function fitWorkbookSeasonalForecast(observations: readonly (readonly [number, number])[], cycle: number) {
  if (!Number.isInteger(cycle) || cycle < 2 || cycle > 366 || observations.length < 2 * cycle) {
    throw new WorkbookError("invalid-input", "Choose a seasonal period from 2 to 366 and select at least two complete cycles.");
  }
  const groups = Array.from({ length: cycle }, () => ({ count: 0, time: 0, value: 0 }));
  let yMean = 0;
  for (const [index, [, value]] of observations.entries()) {
    const group = groups[index % cycle]!;
    group.count++;
    group.time += (index + 1 - group.time) / group.count;
    group.value += (value - group.value) / group.count;
    yMean += value / observations.length;
  }
  // Removing the phase means isolates the common linear trend.
  const centered = observations.map(([, value], index) => {
    const group = groups[index % cycle]!;
    return { x: index + 1 - group.time, y: value - group.value };
  });
  const xx = centered.reduce((sum, { x }) => sum + x * x, 0);
  const xy = centered.reduce((sum, { x, y }) => sum + x * y, 0);
  const slope = xy / xx;
  const yy = observations.reduce((sum, [, value]) => sum + (value - yMean) ** 2, 0);
  const residualSum = centered.reduce((sum, { x, y }) => sum + (y - slope * x) ** 2, 0);
  if (!Number.isFinite(slope) || !Number.isFinite(yy) || !Number.isFinite(residualSum)) {
    throw new WorkbookError("invalid-input", "The source values do not support a finite seasonal fit.");
  }
  return { groups, centered, xx, slope, residualSum, rSquared: yy === 0 ? null : 1 - residualSum / yy };
}
