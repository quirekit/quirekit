import { WorkbookError } from "../../../model/error";

/** @param coverage - Central probability of the prediction interval. @param degrees - Residual degrees of freedom.
 * @returns The positive Student t quantile whose two tails sum to 1 minus the coverage. */
export function workbookForecastCriticalValue(coverage: number, degrees: number): number {
  if (!Number.isInteger(degrees) || degrees < 1) {
    throw new WorkbookError("invalid-input", "Select more historical observations to estimate a prediction interval.");
  }
  if (!Number.isFinite(coverage) || coverage < 0.5 || coverage > 0.999) {
    throw new WorkbookError("invalid-input", "Choose prediction coverage from 50% to 99.9%.");
  }
  // A one-degree t variable has the widest tails. Its Cauchy quantile brackets the solve.
  let lower = 0, upper = Math.tan(Math.PI * coverage / 2);
  for (let iteration = 0; iteration < 44; iteration++) {
    const midpoint = (lower + upper) / 2;
    if (centralStudentProbability(midpoint, degrees) < coverage) lower = midpoint;
    else upper = midpoint;
  }
  return (lower + upper) / 2;
}

/** @param t - A nonnegative Student t variate. @param degrees - Positive integer degrees of freedom.
 * @returns The probability between -t and t. */
function centralStudentProbability(t: number, degrees: number): number {
  // Substituting t = sqrt(degrees) * tan(angle) leaves the integral of
  // cos(angle) ** (degrees - 1). Integrate from zero using the even/odd recurrence.
  const angle = Math.atan(t / Math.sqrt(degrees));
  const sine = Math.sin(angle), cosine = Math.cos(angle), cosineSquared = cosine * cosine;
  const exponent = degrees - 1;
  const start = exponent % 2;
  let partial = start ? sine : angle;
  let total = start ? 1 : Math.PI / 2;
  let power = start ? cosineSquared : cosine;
  for (let n = start + 2; n <= exponent; n += 2) {
    const factor = (n - 1) / n;
    partial = partial * factor + sine * power / n;
    total *= factor;
    power *= cosineSquared;
  }
  return partial / total;
}
