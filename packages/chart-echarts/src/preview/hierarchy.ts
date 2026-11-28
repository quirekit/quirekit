import type { ChartPreview, ChartPreviewPlot } from "@quirekit/chart";
import type { EChartsCoreOption } from "echarts/core";
import { chartPlotInsets } from "../presentation";

/** @param preview - Chart frame. @param plot - Named tree from source data. @returns Static hierarchy options. */
export function compileHierarchyPreview(preview: ChartPreview,
  plot: Extract<ChartPreviewPlot, { kind: "sunburst" | "treemap" }>): EChartsCoreOption {
  const insets = chartPlotInsets(preview), { width, height } = preview.extent;
  const plotWidth = width - insets.left - insets.right, plotHeight = height - insets.top - insets.bottom;
  const series = { type: plot.kind, data: plot.children, silent: true, nodeClick: false, emphasis: { disabled: true },
    label: { show: true, overflow: "truncate" }, itemStyle: { borderWidth: 1, borderColor: "#fff" } };
  return {
    series: [plot.kind === "sunburst" ? {
      ...series, center: [insets.left + plotWidth / 2, insets.top + plotHeight / 2],
      radius: [0, Math.min(plotWidth, plotHeight) * 0.49], sort: null
    } : {
      ...series, ...insets, breadcrumb: { show: false }, roam: false,
      upperLabel: { show: true, height: 16 }, squareRatio: 1
    }]
  };
}
