import type { ChartPreview, ChartPreviewPlot } from "@quirekit/chart";
import type { EChartsCoreOption } from "echarts/core";
import { chartPlotInsets } from "../presentation";

/**
 * Places rings or small pies within the same legend-aware plot rectangle.
 * @param preview - Chart frame and palette.
 * @param plot - Circular data with original labels and values.
 * @returns Renderer primitives for the available data series.
 */
export function compileCircularPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "pie" | "doughnut" }>): EChartsCoreOption {
  const insets = chartPlotInsets(preview);
  const width = preview.extent.width - insets.left - insets.right;
  const height = preview.extent.height - insets.top - insets.bottom;
  const rings = plot.kind === "doughnut", count = plot.series.length;
  const columns = rings ? 1 : Math.max(1, Math.ceil(Math.sqrt(count * width / height)));
  const rows = rings ? 1 : Math.max(1, Math.ceil(count / columns));
  const cellWidth = width / columns, cellHeight = height / rows;
  const radius = Math.min(cellWidth, cellHeight) * 0.46;
  return {
    series: plot.series.map((series, index) => {
      const outer = rings ? radius * (1 - 0.6 * index / count) : radius;
      return {
        name: series.name, type: "pie", silent: true, emphasis: { disabled: true },
        radius: rings ? [outer - radius * 0.6 / count, outer] : radius,
        center: [insets.left + cellWidth * ((rings ? 0 : index % columns) + 0.5),
          insets.top + cellHeight * ((rings ? 0 : Math.floor(index / columns)) + 0.5)],
        label: { show: preview.presentation.dataLabels, position: "inside", formatter: "{c}" },
        data: series.values.flatMap((value, i) => value == null || value < 0 ? [] : [{
          name: series.categories[i], value, itemStyle: { color: preview.style.palette[i % preview.style.palette.length] }
        }])
      };
    })
  };
}

/** @param preview - Chart frame. @param plot - Radar axes and sampled data. @returns Polygonal radar options. */
export function compileRadarPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "radar" }>): EChartsCoreOption {
  const insets = chartPlotInsets(preview), { width, height } = preview.extent;
  const w = width - insets.left - insets.right, h = height - insets.top - insets.bottom;
  let min = 0, max = 0;
  for (const series of plot.series) {
    for (const point of series.values) {
      if (point === null) continue;
      min = Math.min(min, point); max = Math.max(max, point);
    }
  }
  return {
    radar: { shape: "polygon", radius: Math.min(w, h) * 0.42, center: [insets.left + w / 2, insets.top + h / 2],
      indicator: plot.categories.map(name => ({ name, min, max: max === min ? 1 : max })),
      axisName: { show: preview.presentation.categoryAxis, color: "#555555", width: 80, overflow: "truncate" },
      splitArea: { show: false }, splitLine: { lineStyle: { color: "#e8ebee" } } },
    series: [{ type: "radar", silent: true, symbol: plot.markers ? "circle" : "none", symbolSize: 5,
      ...(plot.filled ? { areaStyle: { opacity: 0.3 } } : {}),
      data: plot.series.map(series => ({ name: series.name, value: series.values })) }]
  };
}
