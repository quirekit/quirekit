import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, validateWorkbookRange, workbookColumns, workbookRangeSize, workbookRows } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { assertWorkbookDrawingOrder, copyWorkbookDrawingAnchor } from "../drawing/anchor";
import type { WorkbookDrawingAnchor, WorkbookDrawingSource } from "../types";
import { copyCombinationValueAxes, copyWorkbookChartSeriesPlot, defaultWorkbookChartSeriesPlot, workbookCombinationPlotGroups } from "./combination";
import type { WorkbookChart, WorkbookChartBinding, WorkbookChartSeries, WorkbookChartSeriesPlot, WorkbookChartType } from "./types";

export const workbookChartTypes = ["column", "bar", "line", "area", "pie", "doughnut", "combination"] as const;
export const workbookChartGroupings = ["standard", "stacked", "percentStacked"] as const;
export const workbookChartLegends = ["none", "top", "bottom", "left", "right"] as const;
export const workbookChartBlankPolicies = ["gap", "zero", "span"] as const;
/** Default series colors shared by the live chart and native file writer. */
export const workbookChartPalette = Object.freeze(["#5B9BD5", "#ED7D31", "#A5A5A5", "#FFC000", "#4472C4", "#70AD47"]);
export const maximumWorkbookCharts = 256;
export const maximumWorkbookChartPoints = 1000;
export const maximumWorkbookChartSeries = 16;
export const maximumWorkbookChartText = 255;

/** @param type - Chart family. @returns Whether the expected plot uses a single radial series. */
export function isCircularWorkbookChart(type: WorkbookChart["type"]): boolean {
  return type === "pie" || type === "doughnut";
}

/** @param address - Cell containing a field such as a series label. @returns Single-cell scope. */
function oneCell({ sheetId, row, column }: WorkbookAddress): WorkbookRange {
  return { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
}

/** @param chart - Authored chart. @returns Referenced vectors for display and effects. */
export function workbookChartSources({ binding }: WorkbookChart): readonly WorkbookDrawingSource[] {
  return [
    ...(binding.categories ? [{ role: "categories" as const, range: binding.categories }] : []),
    ...binding.series.map(({ values }) => ({ role: "values" as const, range: values }))
  ];
}

/** @param chart - Authored chart. @returns Every referenced data cell, including linked labels. */
export function workbookChartDataRanges(chart: WorkbookChart): readonly WorkbookRange[] {
  return [
    ...workbookChartSources(chart).map(source => source.range),
    ...chart.binding.series.flatMap(series => series.nameCell ? [oneCell(series.nameCell)] : [])
  ];
}

export { workbookDrawingAnchorRange as workbookChartAnchorRange } from "../drawing/anchor";

/** @param range - Target that will supply data. @returns Default footprint near the source, within the grid. */
export function defaultWorkbookChartAnchor(range: WorkbookRange): WorkbookDrawingAnchor {
  const beside = range.endRow - range.startRow >= 14;
  const row = Math.min(beside ? range.startRow : range.endRow + 2, workbookRows - 14);
  const column = Math.min(beside ? range.endColumn + 2 : range.startColumn, workbookColumns - 7);
  return { sheetId: range.sheetId, from: { row, column, x: 0, y: 0 }, to: { row: row + 13, column: column + 6, x: 0, y: 0 } };
}

/** @param range - Candidate cells. @returns Detached ordered vector of supported length. */
function copyVector(range: WorkbookRange): WorkbookRange {
  validateWorkbookRange(range);
  if (range.startRow !== range.endRow && range.startColumn !== range.endColumn) {
    throw new WorkbookError("invalid-input", "Chart category and value references must each be one row or one column.");
  }
  if (workbookRangeSize(range) > maximumWorkbookChartPoints) {
    throw new WorkbookError("resource-limit", `Use at most ${maximumWorkbookChartPoints} points per chart series.`);
  }
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  return Object.freeze({ sheetId, startRow, endRow, startColumn, endColumn });
}

/** @param series - Series definition. @param plot - Selected plot for this series when combined.
 * @returns Validated copy with exactly one kind of label. */
function copySeries({ values, name, nameCell }: WorkbookChartSeries, plot?: WorkbookChartSeriesPlot): WorkbookChartSeries {
  if (name !== undefined && (typeof name !== "string" || name.length > maximumWorkbookChartText || nameCell)) {
    throw new WorkbookError("invalid-input", "Use a short series label or one name cell.");
  }
  if (nameCell) validateWorkbookAddress(nameCell);
  return Object.freeze({ values: copyVector(values), ...(name !== undefined && { name }),
    ...(nameCell && { nameCell: Object.freeze({ sheetId: nameCell.sheetId, row: nameCell.row, column: nameCell.column }) }),
    ...(plot && { plot: copyWorkbookChartSeriesPlot(plot) }) });
}

/** @param binding - Chart data source. @param type - Selected chart family. @returns Isolated bindings. */
function copyBinding({ categories, series }: WorkbookChartBinding, type: WorkbookChartType): WorkbookChartBinding {
  const circular = isCircularWorkbookChart(type);
  if (!series.length || series.length > maximumWorkbookChartSeries || (circular && series.length > 1)) {
    throw new WorkbookError("invalid-input", circular ? "Pie and doughnut charts require one value series." : "Provide between 1 and 16 chart series.");
  }
  const vectors = series.map((item, index) => {
    const named = item.name === undefined && !item.nameCell ? { ...item, name: `Series ${index + 1}` } : item;
    const plot = type === "combination" ? item.plot ?? defaultWorkbookChartSeriesPlot(index, series.length) : undefined;
    return copySeries(named, plot);
  });
  const labels = categories && copyVector(categories);
  const points = workbookRangeSize(labels ?? vectors[0]!.values);
  if (vectors.some(({ values }) => workbookRangeSize(values) !== points)) {
    throw new WorkbookError("invalid-input", "A chart's category and value vectors must all have the same length.");
  }
  return Object.freeze({ ...(labels && { categories: labels }), series: Object.freeze(vectors) });
}

/** @param chart - Candidate, checkpoint or imported chart. @returns Exact, detached and immutable chart settings. */
export function copyWorkbookChart(chart: WorkbookChart): WorkbookChart {
  const { id, anchor, type, title, grouping, legend, dataLabels, blankPolicy, showHidden, binding, order } = chart;
  const circular = isCircularWorkbookChart(type);
  if (!validateUuid(id) || !workbookChartTypes.includes(type) || !workbookChartGroupings.includes(grouping)
    || (circular && grouping !== "standard") || !workbookChartLegends.includes(legend) || !workbookChartBlankPolicies.includes(blankPolicy)
    || typeof title !== "string" || title.length > maximumWorkbookChartText
    || typeof dataLabels !== "boolean" || typeof showHidden !== "boolean") {
    throw new WorkbookError("invalid-input", "The chart's identity, family, grouping, title and display options must be valid.");
  }
  if (type === "combination" && grouping === "percentStacked") {
    throw new WorkbookError("invalid-input", "Combination charts support standard and stacked plots. Use a percentage value axis for fractional data.");
  }
  const bindings = copyBinding(binding, type);
  const valueAxes = type === "combination" ? copyCombinationValueAxes(chart.valueAxes, workbookCombinationPlotGroups(bindings.series)) : undefined;
  assertWorkbookDrawingOrder(order);
  return Object.freeze({ id: id.toLowerCase(), anchor: copyWorkbookDrawingAnchor(anchor), type, title, grouping, legend, dataLabels, blankPolicy, showHidden,
    binding: bindings, ...(valueAxes && { valueAxes }), ...(order !== undefined && { order }) });
}

/** @param left - Prior canonical chart. @param right - Next canonical chart. @returns Whether they have the same content. */
export function sameWorkbookChart(left: WorkbookChart | null, right: WorkbookChart | null): boolean {
  return left === right || JSON.stringify(left) === JSON.stringify(right);
}
