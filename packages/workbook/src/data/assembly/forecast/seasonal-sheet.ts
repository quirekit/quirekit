import type { WorkbookSummaryReportRow, WorkbookTableDatum } from "../types";
import { fitWorkbookSeasonalForecast } from "./seasonal-fit";
import type { workbookSeasonalTimeline } from "./timeline";

const heading = Object.freeze({ bold: true, background: "#EAF3F0" });
const fitFormat = Object.freeze({ numberFormat: "0.0000", shrinkToFit: true });

/** @param value - Authored heading or computed cache. @param formula - Native formula backing the cache.
 * @returns One cell of the inspectable forecast calculation. */
function datum(value: string | number, formula?: string): WorkbookTableDatum {
  return { value: { status: "value", value }, ...(formula && { formula }), ...(typeof value === "number" && formula && { format: fitFormat }) };
}

/** @param observations - The exact history bound by the report. @param cycle - Observations in a seasonal cycle.
 * @param firstRow - One-based row of the model details below the forecast. @param timeline - Validated regular dates or periods.
 * @returns Pure projections and equivalent ordinary worksheet formulas, with inspectable model rows. */
export function createSeasonalForecastSheet(observations: readonly (readonly [number, number])[], cycle: number,
  firstRow: number, timeline: ReturnType<typeof workbookSeasonalTimeline>) {
  const fit = fitWorkbookSeasonalForecast(observations, cycle);
  const size = observations.length;
  const degrees = size - cycle - 1;
  const standardError = Math.sqrt(fit.residualSum / degrees);
  const slopeCell = `$B$${firstRow + 1}`;
  const errorCell = `$B$${firstRow + 3}`;
  const validCell = `$B$${firstRow + 4}`;
  const firstGroup = firstRow + 7;
  const firstFit = firstGroup + cycle + 2;
  const valueRange = `$B$2:$B$${size + 1}`;
  const timeRange = `$A$2:$A$${size + 1}`;
  /** @param column - Column of the fitted historical values. @returns The complete vector. */
  const fitted = (column: string) => `$${column}$${firstFit}:$${column}$${firstFit + size - 1}`;
  /** @param column - A statistic by seasonal phase. @param phase - Phase number or formula.
   * @returns The sheet expression reading that phase's statistic. */
  const groupAt = (column: string, phase: string | number) => `INDEX($${column}$${firstGroup}:$${column}$${firstGroup + cycle - 1},${phase})`;
  const xx = `SUMSQ(${fitted("C")})`;
  const residual = `SUM(${fitted("E")})`;
  const diagnostics: readonly (readonly [string, WorkbookTableDatum])[] = [
    ["季节周期", datum(cycle)],
    ["每期趋势", datum(fit.slope, `=SUMPRODUCT(${fitted("C")},${fitted("D")})/${xx}`)],
    ["R²", fit.rSquared === null
      ? { value: { status: "error", code: "#DIV/0!" }, formula: `=1-${residual}/DEVSQ(${valueRange})`, format: fitFormat }
      : datum(fit.rSquared, `=1-${residual}/DEVSQ(${valueRange})`)],
    ["残差标准差", datum(standardError, `=SQRT(${residual}/(COUNT(${valueRange})-${cycle + 1}))`)],
    ["时间线有效", datum(1, `=IF(AND(COUNT(${timeRange})=${size},COUNT(${valueRange})=${size},SUM(${fitted("F")})=0),1,0)`)]
  ];
  const rows: WorkbookTableDatum[][] = diagnostics.map(([label, value]) => [{ ...datum(label), format: heading }, value]);
  const summary: WorkbookSummaryReportRow[] = diagnostics.map(([label, value], index) => ({
    row: firstRow - 1 + index, label, cells: [{ column: 1, value: value.value }]
  }));

  // The phase and ordinal vectors are independent of the fitted slope. The group means
  // reference those vectors and the linked history, and the residuals consume their fitted values.
  rows.push([], ["相位", "观测数", "平均期次", "平均历史值"].map(value => ({ ...datum(value), format: heading })));
  for (const [index, group] of fit.groups.entries()) {
    const groupRow = firstGroup + index, phase = `A${groupRow}`;
    rows.push([datum(index + 1), datum(group.count, `=COUNTIF(${fitted("B")},${phase})`),
      datum(group.time, `=AVERAGEIF(${fitted("B")},${phase},${fitted("A")})`),
      datum(group.value, `=AVERAGEIF(${fitted("B")},${phase},${valueRange})`)]);
  }
  rows.push([], ["期次序号", "相位", "中心化期次", "中心化历史值", "残差平方", "间隔偏差"]
    .map(value => ({ ...datum(value), format: heading })));
  for (const [index, centered] of fit.centered.entries()) {
    const row = firstFit + index, phase = `B${row}`;
    const expected = timeline.expected(index);
    rows.push([datum(index + 1), datum(index % cycle + 1, `=MOD(A${row}-1,${cycle})+1`),
      datum(centered.x, `=A${row}-${groupAt("C", phase)}`),
      datum(centered.y, `=B${index + 2}-${groupAt("D", phase)}`),
      datum((centered.y - fit.slope * centered.x) ** 2, `=(D${row}-${slopeCell}*C${row})^2`),
      datum(0, `=IF(ABS(A${index + 2}-(${expected.formula.slice(1)}))<=${expected.tolerance},0,1)`)]);
  }

  /** @param index - One-based period after the source ends. @returns Forecast and variance in the fitted phase. */
  function predict(index: number) {
    const ordinal = size + index, phase = (ordinal - 1) % cycle + 1;
    const group = fit.groups[phase - 1]!;
    const centered = `(${ordinal}-${groupAt("C", phase)})`;
    return {
      value: group.value + fit.slope * (ordinal - group.time),
      formula: `=IF(${validCell}=1,${groupAt("D", phase)}+${slopeCell}*${centered},NA())`,
      leverage: 1 / group.count + (ordinal - group.time) ** 2 / fit.xx,
      leverageFormula: `1/${groupAt("B", phase)}+${centered}^2/${xx}`
    };
  }
  return { timeline, rows, summary, predict, degrees, standardError, errorCell };
}
