import type { WorkbookSummaryReportRow, WorkbookTableDatum, WorkbookTableValue } from "../types";
import { fitWorkbookForecast } from "./fit";

const heading = Object.freeze({ bold: true, background: "#EAF3F0" });
const decimalDisplay = "[>=0.01]0.00##;[<=-0.01]-0.00##;General";

/** @param number - Numeric result in workbook units. @returns A detached preview value. */
function literal(number: number): WorkbookTableValue { return { status: "value", value: number }; }

/** @param observations - Numeric history with distinct increasing times. @param firstRow - One-based row of the statistics.
 * @param interval - Whether to estimate the residual standard error. @returns Linear projection and linked worksheet formulas. */
export function createLinearForecastSheet(observations: readonly (readonly [number, number])[], firstRow: number, interval: boolean) {
  const { slope, intercept, rSquared, xMean, yMean, xx } = fitWorkbookForecast(observations);
  const lastHistoryRow = observations.length + 1;
  const y = `$B$2:$B$${lastHistoryRow}`, x = `$A$2:$A$${lastHistoryRow}`;
  const known = `${y},${x}`;
  const degrees = observations.length - 2;
  const residuals = interval && degrees > 0
    ? observations.reduce((sum, [time, value]) => sum + ((value - yMean) - slope * (time - xMean)) ** 2, 0) : 0;
  const standardError = interval && degrees > 0 ? Math.sqrt(residuals / degrees) : 0;
  const errorCell = `$B$${firstRow + 3}`;
  const diagnostics = [
    { label: "斜率", expression: "SLOPE", value: literal(slope) },
    { label: "截距", expression: "INTERCEPT", value: literal(intercept) },
    { label: "R²", expression: "RSQ", value: rSquared === null ? { status: "error" as const, code: "#DIV/0!" } : literal(rSquared) },
    ...(interval ? [{ label: "残差标准差", expression: "STEYX", value: literal(standardError) }] : [])
  ];
  const rows: WorkbookTableDatum[][] = diagnostics.map(({ label, expression, value }) => [
    { value: { status: "value", value: label }, format: heading },
    { value, format: { ...heading, numberFormat: expression === "RSQ" ? "0.0000" : decimalDisplay, shrinkToFit: true },
      formula: `=${expression}(${known})` }
  ]);
  const summary: WorkbookSummaryReportRow[] = diagnostics.map(({ label, value }, index) => ({
    row: firstRow + index - 1, label, cells: [{ column: 1, value }]
  }));
  /** @param index - One-based period after the source ends. @param time - Future date or numeric period.
   * @returns Predicted value and fit variance. */
  function predict(index: number, time: number) {
    const row = lastHistoryRow + index;
    return {
      value: intercept + slope * time,
      formula: `=FORECAST(A${row},${known})`,
      leverage: 1 / observations.length + (time - xMean) ** 2 / xx,
      leverageFormula: `1/COUNT(${x})+(A${row}-AVERAGE(${x}))^2/DEVSQ(${x})`
    };
  }
  return { rows, summary, predict, degrees, standardError, errorCell };
}
