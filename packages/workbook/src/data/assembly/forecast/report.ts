import { formatWorkbookDate } from "../../../model/date";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookRange, parseWorkbookColumn, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { maximumWorkbookChartPoints } from "../../../presentation/chart/model";
import { createWorkbookTableNames } from "../names";
import { workbookTableOutput } from "../output";
import { missingTableDatum } from "../read";
import type { WorkbookSummaryReportRow, WorkbookTableDatum, WorkbookTablePlan, WorkbookTableReader, WorkbookTableValue } from "../types";
import { fitWorkbookForecast } from "./fit";
import { isWorkbookForecastDate, workbookForecastTimeline } from "./timeline";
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
  const { headers = 1, periods = 2, cadence = "periods", chart = true, includeHidden = true } = options;
  const timeColumn = parseWorkbookColumn(options.timeColumn), valueColumn = parseWorkbookColumn(options.valueColumn);
  const first = Math.min(timeColumn, valueColumn), last = Math.max(timeColumn, valueColumn);
  if (first < target.startColumn || last > target.endColumn || first === last) {
    throw new WorkbookError("invalid-input", "Choose distinct period and value columns inside the selected range.");
  }
  const date = cadence !== "periods";
  const useDateLabels = chart && date;
  const width = useDateLabels ? 5 : 4;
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
  if ((history.length + periods + 5) * width > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "Choose a smaller timeline for this forecast.");
  }
  const { slope, intercept, rSquared } = fitWorkbookForecast(pairs);
  const lastRow = history.length + 1;
  const lastTime = pairs.at(-1)![0];
  const timeline = workbookForecastTimeline(lastTime, pairs.at(-2)![0], lastRow, cadence, options.step, reader.dateSystem);
  const known = `$B$2:$B$${lastRow},$A$2:$A$${lastRow}`;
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
    const value = intercept + slope * time;
    if (time <= previousTime || !Number.isFinite(value)) {
      throw new WorkbookError("invalid-input", "The requested forecast cannot produce distinct periods and finite values.");
    }
    previousTime = time;
    const row = lastRow + index - 1, label = date ? formatWorkbookDate(time, reader.dateSystem) : String(time);
    points.push({ row, time, label, value });
    future.push([{ value: literal(time), formula, format: date ? { ...projection, ...calendar } : projection }, missingTableDatum,
      { value: literal(value), formula: `=FORECAST(A${row + 1},${known})`, format: forecastFormat }, missingTableDatum,
      ...(useDateLabels ? [dateCategory(row + 1, label)] : [])]);
  }
  const captions = [date ? "日期" : "期次", "历史值", "预测值", "来源", ...(useDateLabels ? ["图表日期"] : [])];
  const data = [captions.map(value => ({ value: literal(value), format: heading })), ...history, ...future, []];
  const diagnostics = [
    { label: "斜率", expression: "SLOPE", value: literal(slope) },
    { label: "截距", expression: "INTERCEPT", value: literal(intercept) },
    { label: "R²", expression: "RSQ", value: rSquared === null ? { status: "error" as const, code: "#DIV/0!" } : literal(rSquared) }
  ];
  const summary: WorkbookSummaryReportRow[] = [];
  for (const { label, expression, value } of diagnostics) {
    summary.push({ row: data.length, label, cells: [{ column: 1, value }] });
    data.push([{ value: literal(label), format: heading }, {
      value, format: { ...heading, numberFormat: expression === "RSQ" ? "0.0000" : decimalDisplay, shrinkToFit: true }, formula: `=${expression}(${known})`
    }]);
  }
  const name = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name))(options.name ?? "线性预测");
  const output = workbookTableOutput({ name }, data, width, 1);
  const end = points.at(-1)!.row;
  const forecast: WorkbookForecastOutput = Object.freeze({ cadence, dateSystem: reader.dateSystem, step: timeline.step, points: Object.freeze(points),
    ...(chart && { chart: { startRow: Math.max(1, end - maximumWorkbookChartPoints + 1), endRow: end, categories: useDateLabels ? 4 : 0 } }) });
  const preview = Object.freeze({ ...output.preview, forecast, summary: Object.freeze(summary) });
  return { preview: Object.freeze({ kind: "createForecastReport", sources: Object.freeze([Object.freeze(target)]),
    outputs: Object.freeze([preview]), dataRows: history.length, skippedRows: endRow - startRow + 1 - headers - history.length,
    collisions: 0, errorValues: 0 }), outputs: [{ ...output, preview }] };
}
