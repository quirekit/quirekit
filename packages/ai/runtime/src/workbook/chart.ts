import { formatWorkbookColumn, sameWorkbookChartContent, workbookChartAnchorRange, type WorkbookChart, type WorkbookChartChange } from "@quirekit/workbook";
import { presentWorkbookRange } from "./view";

/** @param chart - Current authored chart. @returns Model-readable chart settings and explicit worksheet source references. */
export function presentWorkbookChart(chart: WorkbookChart) {
  const { anchor, binding, ...settings } = chart;
  /** @param point - One drawing marker. @returns The cell and optional sub-cell coordinates. */
  const marker = ({ row, column, x, y }: WorkbookChart["anchor"]["from"]) => ({
    cell: formatWorkbookColumn(column) + (row + 1), ...(x && { x }), ...(y && { y })
  });
  return {
    ...settings, sheetId: anchor.sheetId, target: presentWorkbookRange(workbookChartAnchorRange(anchor)), position: { from: marker(anchor.from), to: marker(anchor.to) },
    binding: {
      ...(binding.categories && { categories: presentWorkbookRange(binding.categories) }),
      series: binding.series.map(({ values, xValues, name, nameCell, plot }) => ({
        ...(name !== undefined && { name }),
        ...(nameCell && { nameCell: { sheetId: nameCell.sheetId, range: formatWorkbookColumn(nameCell.column) + (nameCell.row + 1) } }),
        values: presentWorkbookRange(values), ...(xValues && { xValues: presentWorkbookRange(xValues) }), ...(plot && { plot })
      }))
    }
  };
}

/** @param change - Planned chart delta. @param sheetNames - Worksheet names in the review.
 * @returns Description of the affected object and proposed data bindings. */
export function describeWorkbookChartChange({ before, after }: WorkbookChartChange, sheetNames: ReadonlyMap<string, string>): string {
  const chart = after ?? before!;
  const { title, type, sheetId, position, binding } = presentWorkbookChart(chart);
  const action = after ? (before ? "Update" : "Insert") : "Remove";
  const location = `"${sheetNames.get(sheetId) ?? sheetId}" ${position.from.cell}–${position.to.cell}`;
  if (!after) return `${action} ${type} chart "${title}" on ${location}.`;
  if (before && before.order !== after.order && after.order !== undefined && sameWorkbookChartContent(before, after)) {
    return `Set drawing order to ${after.order} for ${type} chart "${title}" on ${location}.`;
  }
  const values = binding.series.map(({ values, xValues, plot }) => {
    const source = `${sheetNames.get(values.sheetId) ?? values.sheetId}!${values.range}`;
    if (type === "scatter") {
      const x = xValues ? `${sheetNames.get(xValues.sheetId) ?? xValues.sheetId}!${xValues.range}` : "point indexes";
      return `X ${x}, Y ${source}`;
    }
    return plot ? `${source} (${plot.type}, ${plot.axis} axis)` : source;
  });
  const axes = type === "combination" ? new Set(binding.series.flatMap(series => series.plot ? [series.plot.axis] : []))
    : type === "scatter" ? ["horizontal", "primary"] as const : [];
  const scales = [...axes].map(axis => {
    const scale = chart.valueAxes?.[axis];
    const label = type === "scatter" ? axis === "horizontal" ? "X" : "Y" : axis;
    return `${label} axis ${scale?.min ?? "auto"} to ${scale?.max ?? "auto"}, ${scale?.format ?? "General"} ticks`;
  });
  const settings = scales.length ? " " + scales.join(". ") + "." : "";
  return `${action} ${type} chart "${title}" on ${location} with data from ${values.join(", ")}.${settings}`;
}
