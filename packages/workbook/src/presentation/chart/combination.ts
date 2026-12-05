import { WorkbookError } from "../../model/error";
import type { WorkbookChartSeriesGroup, WorkbookChartSeriesPlot, WorkbookChartTickFormat,
  WorkbookChartValueAxes, WorkbookChartValueScale } from "./types";

export const workbookChartCombinationSeriesTypes = ["column", "line", "area"] as const;
export const workbookChartValueAxes = ["primary", "secondary"] as const;
export const workbookChartTickFormats = ["General", "0%", "0.0%", "0.00%"] as const;

/** @param index - Position among chart data bindings. @param count - Total number of bound series.
 * @returns Standard column and line preset for a combination chart. */
export function defaultWorkbookChartSeriesPlot(index: number, count: number): WorkbookChartSeriesPlot {
  return count > 1 && index === count - 1 ? { type: "line", axis: "secondary" } : { type: "column", axis: "primary" };
}

/** @param series - Ordered chart bindings or corresponding form rows.
 * @returns Distinct groups in first-use order, with each series' original index. */
export function workbookCombinationPlotGroups(series: readonly { readonly plot?: WorkbookChartSeriesPlot | undefined }[]): readonly WorkbookChartSeriesGroup[] {
  const groups = new Map<string, WorkbookChartSeriesPlot & { seriesIndices: number[] }>();
  for (const [index, binding] of series.entries()) {
    const plot = binding.plot ?? defaultWorkbookChartSeriesPlot(index, series.length);
    const key = plot.type + "/" + plot.axis;
    const existing = groups.get(key);
    if (existing) existing.seriesIndices.push(index);
    else groups.set(key, { ...plot, seriesIndices: [index] });
  }
  return [...groups.values()];
}

/** @param plot - Requested assignment, including an applied preset if needed. @returns Validated, detached plot. */
export function copyWorkbookChartSeriesPlot({ type, axis }: WorkbookChartSeriesPlot): WorkbookChartSeriesPlot {
  if (!workbookChartCombinationSeriesTypes.includes(type) || !workbookChartValueAxes.includes(axis)) {
    throw new WorkbookError("invalid-input", "Choose a column, line or area series and a primary or secondary value axis.");
  }
  return Object.freeze({ type, axis });
}

/** @param scale - Explicit axis configuration. @returns Axis overrides, excluding defaults. */
export function copyWorkbookChartValueScale(scale: WorkbookChartValueScale | undefined): WorkbookChartValueScale | undefined {
  if (!scale) return;
  const { min, max, format } = scale;
  if ((min !== undefined && !Number.isFinite(min)) || (max !== undefined && !Number.isFinite(max))
    || (min !== undefined && max !== undefined && (min >= max || !Number.isFinite(max - min)))) {
    throw new WorkbookError("invalid-input", "Value axis bounds must be finite and its minimum must precede its maximum.");
  }
  if (format !== undefined && !workbookChartTickFormats.includes(format)) {
    throw new WorkbookError("invalid-input", "Choose a standard or percentage value axis format.");
  }
  const authoredFormat: WorkbookChartTickFormat | undefined = format === "General" ? undefined : format;
  if (min === undefined && max === undefined && authoredFormat === undefined) return;
  return Object.freeze({ ...(min !== undefined && { min: min || 0 }), ...(max !== undefined && { max: max || 0 }),
    ...(authoredFormat && { format: authoredFormat }) });
}

/** @param axes - Explicit chart scales. @param groups - Bound native groups.
 * @returns Detached scale settings for axes used in a valid combination chart. */
export function copyCombinationValueAxes(axes: WorkbookChartValueAxes | undefined, groups: readonly WorkbookChartSeriesGroup[]): WorkbookChartValueAxes | undefined {
  if (groups.length < 2 || !groups.some(group => group.axis === "primary")) {
    throw new WorkbookError("invalid-input", "A combination chart needs two different plot groups and at least one primary-axis series.");
  }
  const primary = copyWorkbookChartValueScale(axes?.primary);
  const secondary = groups.some(group => group.axis === "secondary") ? copyWorkbookChartValueScale(axes?.secondary) : undefined;
  return primary || secondary ? Object.freeze({ ...(primary && { primary }), ...(secondary && { secondary }) }) : undefined;
}
