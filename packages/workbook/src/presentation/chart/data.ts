import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangeSize } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { maximumWorkbookChartSeries } from "./model";
import type { WorkbookChart, WorkbookChartBinding, WorkbookChartData, WorkbookChartPointReader, WorkbookChartRangeLayout, WorkbookChartSeries } from "./types";

/** @param range - Selected rectangle. @param layout - Series, headers and categories arrangement.
 * @returns Live references resolved using the rectangle's sheet identity. */
export function bindWorkbookChartRange(range: WorkbookRange, layout: WorkbookChartRangeLayout = {}): WorkbookChartBinding {
  validateWorkbookRange(range);
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  const byRows = layout.seriesBy === "rows";
  const firstPoint = byRows ? startColumn : startRow;
  const lastPoint = byRows ? endColumn : endRow;
  const firstSeries = byRows ? startRow : startColumn;
  const lastSeries = byRows ? endRow : endColumn;
  const headers = layout.headers ?? firstPoint < lastPoint;
  const categories = layout.categories ?? firstSeries < lastSeries;
  const start = firstPoint + (headers ? 1 : 0);
  const first = firstSeries + (categories ? 1 : 0);
  if (start > lastPoint || first > lastSeries || lastSeries - first >= maximumWorkbookChartSeries) {
    throw new WorkbookError("invalid-input", "Select a data range with room for the chosen headers and up to 16 value series.");
  }
  /** @param index - Series index on the column or row axis. @returns Its data excluding the header. */
  function vector(index: number): WorkbookRange {
    return byRows
      ? { sheetId, startRow: index, endRow: index, startColumn: start, endColumn: lastPoint }
      : { sheetId, startRow: start, endRow: lastPoint, startColumn: index, endColumn: index };
  }
  const series: WorkbookChartSeries[] = [];
  for (let index = first; index <= lastSeries; index++) {
    series.push({ values: vector(index), ...(headers && { nameCell: {
      sheetId, row: byRows ? index : firstPoint, column: byRows ? firstPoint : index
    } }) });
  }
  return { ...(categories && { categories: vector(firstSeries) }), series };
}

/** @param vector - Local data row or column. @param index - Index in that vector. @returns Corresponding cell. */
function point({ sheetId, startRow, endRow, startColumn, endColumn }: WorkbookRange, index: number): WorkbookAddress {
  return { sheetId, row: startRow === endRow ? startRow : startRow + index, column: startColumn === endColumn ? startColumn : startColumn + index };
}

/** @param chart - Validated chart with reference-bound data. @param reader - Values and optionally visibility of this revision.
 * @returns Unformatted typed data for the current rendering or native cache. */
export function readWorkbookChartData(chart: WorkbookChart, reader: WorkbookChartPointReader): WorkbookChartData {
  const { categories: labels, series: bindings } = chart.binding;
  const count = workbookRangeSize(bindings[0]!.values);
  const categories: string[] = [];
  const series = bindings.map((): { name: string; values: (number | null)[] } => ({ name: "", values: [] }));
  let hasFormula = false;
  /** @param address - Cell from one of the bound ranges. @returns Its current value. */
  function value(address: WorkbookAddress) {
    const { result, formula } = reader.read(address);
    hasFormula ||= formula === true;
    return result.status === "value" ? result.value : null;
  }
  for (const [index, binding] of bindings.entries()) {
    const name = binding.nameCell ? value(binding.nameCell) : binding.name;
    series[index]!.name = name === null || name === undefined ? `Series ${index + 1}` : String(name);
  }
  for (let index = 0; index < count; index++) {
    const label = labels && point(labels, index);
    const points = bindings.map(binding => point(binding.values, index));
    const visible = points.map(address => chart.showHidden || !reader.hidden?.(address));
    if ((!chart.showHidden && label && reader.hidden?.(label)) || !visible.some(Boolean)) continue;
    categories.push(label ? String(value(label) ?? "") : String(index + 1));
    for (const [seriesIndex, address] of points.entries()) {
      const result = visible[seriesIndex] ? value(address) : null;
      series[seriesIndex]!.values.push(typeof result === "number" && Number.isFinite(result) ? result : null);
    }
  }
  return { categories, series, hasFormula };
}
