import type { ChartPreview } from "@quirekit/chart";
import type { EChartsCoreOption } from "echarts/core";
import { compileChartPresentation } from "../presentation";
import { compileCartesianPreview } from "./cartesian";
import { compileLegendEntries } from "./series-style";
import { compileHierarchyPreview } from "./hierarchy";
import { compileCircularPreview, compileRadarPreview } from "./radial";
import { compileBoxPreview, compileHeatmapPreview, compileStockPreview } from "./statistical";
import { compileWaterfallPreview } from "./waterfall";

/**
 * Compiles the bounded, renderer-neutral cache projection into static primitives.
 * @param preview - Read-only original chart data.
 * @param fontFamily - Host-resolved document typography.
 * @param density - Backing pixels per chart layout pixel.
 * @returns Complete chart options owned by the adapter.
 */
export function compileChartPreviewOption(preview: ChartPreview, fontFamily: string, density: number): EChartsCoreOption {
  const presentation = { ...compileChartPresentation(preview, fontFamily),
    ...(preview.frame?.fill && { backgroundColor: preview.frame.fill }) };
  const plot = preview.plot;
  switch (plot.kind) {
    case "cartesian": return { ...presentation, ...compileCartesianPreview(preview, plot),
      legend: { ...(presentation as { legend?: object }).legend, data: compileLegendEntries(plot.series) } };
    case "pie": case "doughnut": return { ...presentation, ...compileCircularPreview(preview, plot, density) };
    case "radar": return { ...presentation, ...compileRadarPreview(preview, plot) };
    case "stock": return { ...presentation, ...compileStockPreview(preview, plot) };
    case "heatmap": return { ...presentation, ...compileHeatmapPreview(preview, plot) };
    case "waterfall": return { ...presentation, ...compileWaterfallPreview(preview, plot) };
    case "boxplot": return { ...presentation, ...compileBoxPreview(preview, plot) };
    case "sunburst": case "treemap": return { ...presentation, ...compileHierarchyPreview(preview, plot) };
  }
}
