import { WorkbookError } from "../../../model/error";

/** @param points - Independent and response values, at least two with distinct periods.
 * @returns Ordinary least squares coefficients and fit quality for preview and cache calculations. */
export function fitWorkbookForecast(points: readonly (readonly [x: number, y: number])[]) {
  const size = points.length;
  let xMean = 0, yMean = 0;
  for (const [x, y] of points) {
    xMean += x / size;
    yMean += y / size;
  }
  let xx = 0, xy = 0, yy = 0;
  for (const [x, y] of points) {
    const dx = x - xMean, dy = y - yMean;
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  }
  const slope = xy / xx;
  const intercept = yMean - slope * xMean;
  if (!(xx > 0) || !Number.isFinite(xx) || !Number.isFinite(yy) || !Number.isFinite(slope) || !Number.isFinite(intercept)) {
    throw new WorkbookError("invalid-input", "The source values do not support a finite linear fit.");
  }
  const rSquared = yy === 0 ? null : Math.min(1, (xy / Math.sqrt(xx) / Math.sqrt(yy)) ** 2);
  return { slope, intercept, rSquared, xMean, yMean, xx };
}
