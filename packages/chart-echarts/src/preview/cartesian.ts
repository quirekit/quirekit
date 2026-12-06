import type { ChartPreview, ChartPreviewCartesianSeries, ChartPreviewCategorySeries, ChartPreviewPlot } from "@quirekit/chart";
import type { EChartsCoreOption } from "echarts/core";
import { chartPlotInsets } from "../presentation";
import { compilePreviewAxis } from "./axes";
import { compileSeriesStyle } from "./series-style";

/**
 * Compiles all numeric and categorical series into their authored axis pairs.
 * @param preview - Static chart frame and labels.
 * @param plot - Cartesian scales and bound series.
 * @returns Plot-specific ECharts options.
 */
export function compileCartesianPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "cartesian" }>): EChartsCoreOption {
  const totals = new Map<number, readonly [number[], number[]]>();
  let largestBubble = 0;
  for (const series of plot.series) {
    if ("points" in series) {
      for (const point of series.points) largestBubble = Math.max(largestBubble, point?.[2] ?? 0);
    } else if (series.grouping === "percentStacked") {
      const denominators = totals.get(series.group) ?? [[], []] as const;
      for (const [index, value] of series.values.entries()) {
        if (value === null) continue;
        const target = denominators[value < 0 ? 1 : 0];
        target[index] = (target[index] ?? 0) + Math.abs(value);
      }
      totals.set(series.group, denominators);
    }
  }
  const insets = chartPlotInsets(preview);
  const legend = preview.presentation.legend;
  const multipleAxes = plot.xAxes.length > 1 || plot.yAxes.length > 1;
  // Reserve legend space while letting ECharts fit actual tick labels on both sides of the same plot.
  const grid = multipleAxes && [...plot.xAxes, ...plot.yAxes].some(axis => axis.atEdge) ? {
    ...insets,
    outerBounds: {
      left: legend === "left" ? insets.left - 7 : 8,
      right: legend === "right" ? insets.right - 7 : 8,
      top: legend === "top" ? insets.top - 7 : preview.presentation.title ? 34 : 8,
      bottom: legend === "bottom" ? 38 : 8
    }
  } : insets;
  return {
    grid,
    xAxis: plot.xAxes.map((axis, index) => compilePreviewAxis(axis, true, index)),
    yAxis: plot.yAxes.map((axis, index) => compilePreviewAxis(axis, false, index)),
    series: plot.series.map(series => compileSeries(preview, series, largestBubble,
      "group" in series ? totals.get(series.group) : undefined))
  };
}

/**
 * Converts the neutral series to one renderer primitive.
 * @param preview - Shared frame and author label visibility.
 * @param series - One bound series.
 * @param largestBubble - Maximum magnitude across bubble series on the same plot.
 * @param denominators - Positive and negative totals of a percent stack.
 * @returns Static series options with renderer-only styling.
 */
function compileSeries(preview: ChartPreview, series: ChartPreviewCartesianSeries, largestBubble: number,
  denominators?: readonly [number[], number[]]): EChartsCoreOption {
  const common = { name: series.name, xAxisIndex: series.xAxis, yAxisIndex: series.yAxis, silent: true,
    emphasis: { disabled: true }, ...compileSeriesStyle(series) };
  if ("points" in series) {
    const maxDiameter = Math.max(8, Math.min(preview.extent.width, preview.extent.height) * 0.18);
    const labels = series.dataLabels === true;
    return {
      ...common, type: series.line === "none" ? "scatter" : "line", smooth: series.line === "smooth",
      data: series.points.map(point => point ?? [null, null]), showSymbol: series.markers || labels, clip: true,
      connectNulls: series.connectNulls ?? false,
      ...(labels && { label: { show: true, position: "top",
        formatter: (point: { dataIndex: number }) => String(series.points[point.dataIndex]?.[1] ?? "") } }),
      symbolSize: series.kind === "bubble" ? (point: readonly number[]) => {
        const fraction = largestBubble > 0 ? (point[2] ?? 0) / largestBubble : 0;
        return maxDiameter * series.bubbleScale * (series.bubbleArea ? Math.sqrt(fraction) : fraction);
      } : series.markers ? series.marker?.size ?? 5 : labels ? 1 : 0
    };
  }
  const bar = series.kind === "bar";
  const labels = series.dataLabels ?? preview.presentation.dataLabels;
  return {
    ...common, type: bar ? "bar" : "line", data: categoryValues(series, denominators),
    ...(series.grouping === "standard" ? {} : { stack: `plot-${series.group}` }),
    ...(series.kind === "area" ? { areaStyle: { opacity: 0.75 } } : {}),
    // A markerless native line or area series still needs an attachment point for each authored label.
    connectNulls: series.connectNulls, smooth: series.smooth, showSymbol: series.markers || series.dataLabels === true,
    symbolSize: series.markers ? series.marker?.size ?? 5 : series.dataLabels === undefined ? 5 : 1,
    clip: true, barMaxWidth: 48,
    label: { show: labels, position: bar && series.horizontal ? "right" : "top",
      formatter: (point: { dataIndex: number }) => String(series.values[point.dataIndex] ?? "") }
  };
}

/**
 * Normalizes stacks positive and negative independently.
 * @param series - Source series with unmodified values.
 * @param denominators - Same-sign sum for all series at each category.
 * @returns The numeric coordinates to plot.
 */
function categoryValues(series: ChartPreviewCategorySeries, denominators?: readonly [number[], number[]]) {
  if (denominators === undefined) return series.values;
  return series.values.map((value, index) => {
    if (value === null) return null;
    const total = denominators[value < 0 ? 1 : 0][index] ?? 0;
    return total === 0 ? 0 : value / total * 100;
  });
}
