import { formatWorkbookDate } from "../../../model/date";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange, parseWorkbookColumn, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { maximumWorkbookChartPoints } from "../../../presentation/chart/model";
import { createWorkbookTableNames } from "../names";
import { workbookTableOutput } from "../output";
import { missingTableDatum } from "../read";
import type { WorkbookTableDatum, WorkbookTablePlan, WorkbookTableReader, WorkbookTableValue } from "../types";
import { workbookForecastCriticalValue } from "./interval";
import { createLinearForecastSheet } from "./linear-sheet";
import { createSeasonalForecastSheet } from "./seasonal-sheet";
import { isWorkbookForecastDate, workbookForecastTimeline, workbookSeasonalTimeline } from "./timeline";
import type { WorkbookForecastOptions, WorkbookForecastOutput, WorkbookForecastPoint } from "./types";

const heading = Object.freeze({ bold: true, background: "#EAF3F0" });
const projection = Object.freeze({ bold: true, background: "#EFF3FA", shrinkToFit: true });
const calendar = Object.freeze({ numberFormat: "yyyy-mm-dd", shrinkToFit: true });
const decimalDisplay = "[>=0.01]0.00##;[<=-0.01]-0.00##;General";

/** @param value - Entered scalar. @returns A typed value suitable for a report formula cache. */
function literal(value: string | number): WorkbookTableValue { return { status: "value", value }; }

/** @param row - One-based output row. @param title - Visible period label.
 * @returns A native formula for the chart's date category. */
function dateCategory(row: number, title: string): WorkbookTableDatum {
  return { value: literal(title), formula: `=TEXT(A${row},"yyyy-mm-dd")` };
}

/** @param time - Current timeline input. @param value - Current response input.
 * @param row - One-based source row. @returns Numeric pair or an empty source row. */
function readPair(time: ReturnType<WorkbookTableReader["result"]>, value: ReturnType<WorkbookTableReader["result"]>, row: number) {
  if (time.status === "pending" || time.status === "unavailable" || value.status === "pending" || value.status === "unavailable") {
    throw new WorkbookError("calculation-unavailable", `Calculate the source formulas in row ${row} before forecasting.`);
  }
  if (time.status === "value" && value.status === "value") {
    if (time.value === null && value.value === null) return;
    if (typeof time.value === "number" && typeof value.value === "number" && Number.isFinite(time.value) && Number.isFinite(value.value)) {
      return [time.value, value.value] as const;
    }
  }
  throw new WorkbookError("invalid-input", `Row ${row} needs a numeric period and a numeric observation.`);
}

/** @param target - Accepted data rectangle. @param options - Native forecast settings.
 * @param reader - Dates, observations and visibility at one revision. @returns Table, checked formula inputs, and chart data. */
export function planWorkbookForecastReport(target: WorkbookRange, options: WorkbookForecastOptions, reader: WorkbookTableReader): WorkbookTablePlan {
  const { sheetId, startRow, endRow } = target;
  const { headers = 1, periods = 2, cadence = "periods", chart = true, includeHidden = true, seasonalPeriod: cycle, confidenceLevel } = options;
  const timeColumn = parseWorkbookColumn(options.timeColumn), valueColumn = parseWorkbookColumn(options.valueColumn);
  const first = Math.min(timeColumn, valueColumn), last = Math.max(timeColumn, valueColumn);
  if (first < target.startColumn || last > target.endColumn || first === last) {
    throw new WorkbookError("invalid-input", "Choose distinct period and value columns inside the selected range.");
  }
  const date = cadence !== "periods";
  const useDateLabels = chart && date;
  const bandStart = useDateLabels ? 5 : 4;
  const withBounds = confidenceLevel !== undefined;
  const width = Math.max(bandStart + (withBounds ? 2 : 0), cycle === undefined ? 0 : 6);
  const sheet = reader.sheetName(sheetId);
  const pairs: (readonly [number, number])[] = [];
  const history: WorkbookTableDatum[][] = [];

  // Capture each eligible observation and the exact row it came from. Worksheet formulas use the compacted series.
  for (let row = startRow + headers; row <= endRow; row++) {
    if (!includeHidden && reader.hidden(sheetId, row)) continue;
    const x = { sheetId, row, column: timeColumn }, y = { sheetId, row, column: valueColumn };
    const pair = readPair(reader.result(x), reader.result(y), row + 1);
    if (!pair) continue;
    const [time, value] = pair;
    if ((date && !isWorkbookForecastDate(time, reader.dateSystem)) || (pairs.length && time <= pairs.at(-1)![0])) {
      throw new WorkbookError("invalid-input", `Row ${row + 1} needs a valid period later than the previous observation.`);
    }
    pairs.push(pair);
    const link = { sheetId, startRow: row, endRow: row, startColumn: first, endColumn: last };
    history.push([{ source: x, value: literal(time), ...(date && { format: calendar }) }, { source: y, value: literal(value) },
      missingTableDatum, { link, value: literal(`${sheet}!${formatWorkbookRange(link)}`) },
      ...(useDateLabels ? [dateCategory(history.length + 2, formatWorkbookDate(time, reader.dateSystem))] : [])]);
  }
  if (history.length < 2) throw new WorkbookError("invalid-input", "Select at least two complete observations with increasing periods.");
  const statisticsRows = cycle === undefined ? 3 + Number(withBounds) : history.length + cycle + 9;
  if ((history.length + periods + statisticsRows + (withBounds ? 4 : 2)) * width > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "Choose a smaller timeline for this forecast.");
  }
  const lastRow = history.length + 1;
  const lastTime = pairs.at(-1)![0];
  const intervalRow = lastRow + periods + 2;
  const firstModelRow = intervalRow + (withBounds ? 2 : 0);
  const model = cycle === undefined
    ? { ...createLinearForecastSheet(pairs, firstModelRow, withBounds),
      timeline: workbookForecastTimeline(lastTime, pairs.at(-2)![0], lastRow, cadence, options.step, reader.dateSystem) }
    : createSeasonalForecastSheet(pairs, cycle, firstModelRow, workbookSeasonalTimeline(pairs, cadence, options.step, reader.dateSystem));
  const { timeline } = model;
  const critical = withBounds ? workbookForecastCriticalValue(confidenceLevel, model.degrees) : undefined;
  const lastObservation = history.at(-1)!;
  const sourceFormat = options.copyFormats === false ? undefined : reader.format(lastObservation[1]!.source!)?.numberFormat;
  const forecastFormat = { ...projection, numberFormat: sourceFormat && sourceFormat.toLowerCase() !== "general" ? sourceFormat : decimalDisplay };
  if (chart) lastObservation[2] = { value: literal(pairs.at(-1)![1]), formula: `=B${lastRow}`,
    format: { numberFormat: forecastFormat.numberFormat, shrinkToFit: true } };

  // Project future periods in workbook units. Keep the exact formulas for recalculation after source changes.
  const points: WorkbookForecastPoint[] = [];
  const future: WorkbookTableDatum[][] = [];
  let previousTime = lastTime;
  for (let index = 1; index <= periods; index++) {
    const { time, formula } = timeline.project(index);
    const row = lastRow + index - 1, label = date ? formatWorkbookDate(time, reader.dateSystem) : String(time);
    const prediction = model.predict(index, time);
    const { value } = prediction;
    if (time <= previousTime || !Number.isFinite(value)) {
      throw new WorkbookError("invalid-input", "The requested forecast cannot produce distinct periods and finite values.");
    }
    previousTime = time;
    const bounds: WorkbookTableDatum[] = [];
    let point: WorkbookForecastPoint = { row, time, label, value };
    if (critical !== undefined) {
      const margin = critical * model.standardError * Math.sqrt(1 + prediction.leverage);
      const lower = value - margin, upper = value + margin;
      if (!Number.isFinite(lower) || !Number.isFinite(upper)) {
        throw new WorkbookError("invalid-input", "The requested prediction interval is outside the numeric range.");
      }
      const spread = `$B$${intervalRow + 1}*${model.errorCell}*SQRT(1+${prediction.leverageFormula})`;
      bounds.push({ value: literal(lower), formula: `=C${row + 1}-${spread}`, format: forecastFormat },
        { value: literal(upper), formula: `=C${row + 1}+${spread}`, format: forecastFormat });
      point = { ...point, lower, upper };
    }
    points.push(point);
    future.push([{ value: literal(time), formula, format: date ? { ...projection, ...calendar } : projection }, missingTableDatum,
      { value: literal(value), formula: prediction.formula, format: forecastFormat }, missingTableDatum,
      ...(useDateLabels ? [dateCategory(row + 1, label)] : []), ...bounds]);
  }
  const captions = [date ? "日期" : "期次", "历史值", "预测值", "来源", ...(useDateLabels ? ["图表日期"] : []),
    ...(withBounds ? ["预测下限", "预测上限"] : [])];
  const data = [captions.map(value => ({ value: literal(value), format: heading })), ...history, ...future, []];
  if (confidenceLevel !== undefined && critical !== undefined) {
    const degrees = `COUNT($B$2:$B$${lastRow})-${cycle === undefined ? 2 : cycle + 1}`;
    data.push([{ value: literal("预测区间覆盖率"), format: heading }, { value: literal(confidenceLevel), format: { numberFormat: "0.0%" } }],
      [{ value: literal("t 临界值"), format: heading }, { value: literal(critical), formula: `=TINV(1-B${intervalRow},${degrees})` }]);
  }
  data.push(...model.rows);
  const name = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name))(options.name ?? "线性预测");
  const output = workbookTableOutput({ name }, data, width, 1);
  const end = points.at(-1)!.row;
  const forecast: WorkbookForecastOutput = Object.freeze({ cadence, dateSystem: reader.dateSystem, step: timeline.step, points: Object.freeze(points),
    ...(cycle !== undefined && { seasonalPeriod: cycle }),
    ...(withBounds && { confidenceLevel, bounds: [bandStart, bandStart + 1] as const }),
    ...(chart && { chart: { startRow: Math.max(1, end - maximumWorkbookChartPoints + 1), endRow: end, categories: useDateLabels ? 4 : 0 } }) });
  const preview = Object.freeze({ ...output.preview, forecast, summary: Object.freeze(model.summary) });
  return { preview: Object.freeze({ kind: "createForecastReport", sources: Object.freeze([Object.freeze(target)]),
    outputs: Object.freeze([preview]), dataRows: history.length, skippedRows: endRow - startRow + 1 - headers - history.length,
    collisions: 0, errorValues: 0 }), outputs: [{ ...output, preview }] };
}
