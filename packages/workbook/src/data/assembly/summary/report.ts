import { isWorkbookSpreadsheetErrorCode } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { formatWorkbookColumn, formatWorkbookRange, parseWorkbookColumn, workbookColumns, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { createWorkbookTableNames } from "../names";
import { workbookTableOutput } from "../output";
import { missingTableDatum } from "../read";
import type {
  WorkbookSummaryMetric, WorkbookSummaryReportOptions, WorkbookSummaryReportRow, WorkbookTableDatum, WorkbookTablePlan, WorkbookTableReader, WorkbookTableValue
} from "../types";
import { workbookSummaryMetricLabels } from "./metrics";

const heading = Object.freeze({ bold: true, background: "#EAF3F0" });

/** @param range - Accepted source rectangle. @param requested - Optional ordered columns.
 * @returns Unique source indices within the chosen range. */
function sourceColumns(range: WorkbookRange, requested?: readonly string[]): number[] {
  const columns = requested?.map(parseWorkbookColumn)
    ?? Array.from({ length: range.endColumn - range.startColumn + 1 }, (_, index) => range.startColumn + index);
  if (new Set(columns).size !== columns.length || columns.some(column => column < range.startColumn || column > range.endColumn)) {
    throw new WorkbookError("invalid-input", "Choose distinct summary columns inside the selected data.");
  }
  return columns;
}

/** @param rows - Typed output data, excluding the header and summary rows. @param column - Output column.
 * @returns Numeric statistics and the first source error for Excel formula semantics. */
function statistics(rows: readonly (readonly WorkbookTableDatum[])[], column: number) {
  let count = 0, sum = 0, min = Infinity, max = -Infinity;
  let error: Extract<WorkbookTableValue, { status: "error" }> | undefined;
  for (const row of rows) {
    const result = row[column]!.value;
    if (result.status === "error") { error ??= result; continue; }
    const { value } = result;
    if (typeof value !== "number") continue;
    count++;
    sum += value;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return { count, sum, average: count ? sum / count : NaN, min: count ? min : 0, max: count ? max : 0, error };
}

/** @param metric - Chosen reduction. @param stats - Data statistics.
 * @returns Numeric preview or the formula's error code. */
function metricValue(metric: WorkbookSummaryMetric, stats: ReturnType<typeof statistics>): WorkbookTableValue {
  if (stats.error && metric !== "count") return stats.error;
  if (metric === "average" && stats.count === 0) return { status: "error", code: "#DIV/0!" };
  const value = stats[metric];
  return Number.isFinite(value) ? { status: "value", value } : { status: "error", code: "#NUM!" };
}

/** @param target - Validated source rectangle. @param options - Column selection and numeric reductions.
 * @param reader - Values and visibility at one revision. @returns Native report and previews of its typed metrics. */
export function planWorkbookSummaryReport(target: WorkbookRange, options: WorkbookSummaryReportOptions, reader: WorkbookTableReader): WorkbookTablePlan {
  const { sheetId, startRow, endRow } = target;
  const { headers = 1, includeHidden = true, contents = "links", metrics = ["sum", "average"] } = options;
  const columns = sourceColumns(target, options.columns);
  const width = columns.length + 1;
  if (width > workbookColumns) throw new WorkbookError("resource-limit", "Leave room for the source column in the result table.");
  if (new Set(metrics).size !== metrics.length) throw new WorkbookError("invalid-input", "Choose distinct summary metrics.");
  if (headers >= endRow - startRow + 1) throw new WorkbookError("invalid-input", "Select some source rows below the report headers.");
  const requestedValues = options.valueColumns && sourceColumns(target, options.valueColumns);
  const indexes = new Map(columns.map((source, column) => [source, column]));
  if (requestedValues?.some(column => !indexes.has(column))) throw new WorkbookError("invalid-input", "Include each summarized column in the output fields.");
  const sheet = reader.sheetName(sheetId);

  let errorValues = 0;
  /** @param row - Source row. @returns Typed values with their original worksheet addresses. */
  function readRow(row: number): WorkbookTableDatum[] {
    return columns.map(column => {
      const source = { sheetId, row, column };
      const value = reader.result(source);
      if (value.status !== "value" && value.status !== "error") throw new WorkbookError("calculation-unavailable", "Calculate the source formulas before summarizing them.");
      // A detached workbook recomputes its metrics over these exact literals. Only errors
      // without a native worksheet representation must fall back to text in a value copy.
      if (value.status === "error" && (contents === "values" || row < startRow + headers) && !isWorkbookSpreadsheetErrorCode(value.code)) {
        errorValues++;
        return { source, value: { status: "value", value: value.code } };
      }
      return { source, value };
    });
  }

  // Capture eligible source rows once. Keep the exact row coordinates for both the cell references and the navigation link.
  const labels: WorkbookTableDatum[][] = [];
  for (let index = 0; index < headers; index++) {
    labels.push(readRow(startRow + index).map(datum => ({ ...datum, format: heading })));
  }
  if (!labels.length) labels.push(columns.map(column => ({ value: { status: "value", value: formatWorkbookColumn(column) }, format: heading })));
  for (const [index, row] of labels.entries()) row.push({ value: { status: "value", value: index === labels.length - 1 ? "来源" : null }, format: heading });
  const rows: WorkbookTableDatum[][] = [];
  for (let row = startRow + headers; row <= endRow; row++) {
    if (!includeHidden && reader.hidden(sheetId, row)) continue;
    const data = readRow(row);
    if (data.every(({ value }) => value.status === "value" && value.value === null)) continue;
    const link = { ...target, startRow: row, endRow: row };
    rows.push([...data, { value: { status: "value", value: `${sheet}!${formatWorkbookRange(link)}` }, link }]);
  }
  if (!rows.length) throw new WorkbookError("invalid-input", "The selection has no eligible data rows to summarize.");
  if ((labels.length + rows.length + metrics.length) * width > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "Choose a smaller source selection for the summary report.");
  }

  // Generate formulas over the compacted output body and retain typed samples for the report preview.
  const selected = requestedValues?.map(column => indexes.get(column)!) ?? columns.map((_, column) => column);
  const stats = selected.map(column => ({ column, values: statistics(rows, column) })).filter(({ values }) => requestedValues || values.count > 0);
  if (!stats.length) throw new WorkbookError("invalid-input", "Choose a column containing numbers, or specify the columns to summarize.");
  const summary: WorkbookSummaryReportRow[] = [];
  const footers = metrics.map((metric, index) => {
    const label = workbookSummaryMetricLabels[metric];
    const inputs = Array.from({ length: width }, () => missingTableDatum);
    const cells = stats.map(({ column, values }) => {
      const letter = formatWorkbookColumn(column);
      const first = labels.length + 1, last = labels.length + rows.length;
      const value = metricValue(metric, values);
      inputs[column] = { value, formula: `=${metric.toUpperCase()}(${letter}${first}:${letter}${last})`, format: heading };
      return { column, value };
    });
    inputs[width - 1] = { value: { status: "value", value: label }, format: heading };
    summary.push({ row: labels.length + rows.length + index, label, cells });
    return inputs;
  });
  const name = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name))(options.name ?? "汇总结果");
  const output = workbookTableOutput({ name }, [...labels, ...rows, ...footers], width, labels.length);
  const preview = Object.freeze({ ...output.preview,
    sample: Object.freeze(output.preview.sample.slice(0, labels.length + rows.length)), summary: Object.freeze(summary) });
  return { preview: Object.freeze({ kind: "createSummaryReport", sources: Object.freeze([Object.freeze(target)]), outputs: Object.freeze([preview]),
    dataRows: rows.length, skippedRows: endRow - startRow + 1 - headers - rows.length, collisions: 0, errorValues }),
    outputs: [{ ...output, preview, preserveErrors: true }] };
}
