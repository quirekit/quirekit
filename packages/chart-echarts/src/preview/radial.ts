import type { ChartPreview, ChartPreviewLayoutValue, ChartPreviewPieSeries, ChartPreviewPlot, ChartPreviewPlotLayout } from "@quirekit/chart";
import type { EChartsCoreOption } from "echarts/core";
import { chartPlotInsets } from "../presentation";
import { composeSliceLabel } from "./labels";

/** @param extent - Size of the local chart frame along this axis. @param start - Automatic leading edge.
 * @param length - Automatic plot length. @param origin - Authored start, when present. @param size - Authored size, when present.
 * @returns Leading edge and length, or undefined when the manual layout would exceed the frame. */
function plotAxis(extent: number, start: number, length: number, origin?: ChartPreviewLayoutValue, size?: ChartPreviewLayoutValue) {
  const leading = origin ? origin.fraction * extent + (origin.mode === "factor" ? start : 0) : start;
  const span = size ? size.fraction * extent - (size.mode === "edge" ? leading : 0) : length;
  if (Number.isFinite(leading) && Number.isFinite(span) && leading >= 0 && span > 0 && leading + span <= extent + 1e-6) {
    return [leading, span] as const;
  }
}

/** @param layout - Original manual layout. @param preview - Measured chart surface.
 * @param left - Automatic x. @param top - Automatic y. @param width - Automatic width. @param height - Automatic height.
 * @returns The admitted rectangular plot in chart-local CSS pixels. */
function manualPlot(layout: ChartPreviewPlotLayout, preview: ChartPreview, left: number, top: number, width: number, height: number) {
  const horizontal = plotAxis(preview.extent.width, left, width, layout.x, layout.width);
  const vertical = plotAxis(preview.extent.height, top, height, layout.y, layout.height);
  if (horizontal && vertical) return { left: horizontal[0], top: vertical[0], width: horizontal[1], height: vertical[1] };
}

/** @param series - Original cached series. @param index - Index in the unfiltered source cache.
 * @param fallback - Default slice color. @param density - Backing pixels per chart layout pixel.
 * @returns Resolved slice paint, with point overrides ahead of series paint. */
function slicePaint(series: ChartPreviewPieSeries, index: number, fallback: string | undefined, density: number) {
  const { fill, outline } = { ...series.paint, ...series.points?.[index] };
  return {
    color: fill === undefined ? fallback : fill ?? "transparent",
    ...(outline && { borderColor: outline.color, borderWidth: outline.width || 1 / density })
  };
}

/**
 * Places rings or small pies within the same legend-aware plot rectangle.
 * @param preview - Chart frame and palette.
 * @param plot - Circular data with original labels and values.
 * @param density - Backing pixels per chart layout pixel.
 * @returns Renderer primitives for the available data series.
 */
export function compileCircularPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "pie" | "doughnut" }>,
  density: number): EChartsCoreOption {
  const insets = chartPlotInsets(preview);
  const autoWidth = preview.extent.width - insets.left - insets.right;
  const autoLeft = plot.categoryLabels && preview.presentation.legend === "none" ? (insets.left + insets.right) / 2 : insets.left;
  const autoHeight = preview.extent.height - insets.top - insets.bottom;
  const manual = plot.layout && manualPlot(plot.layout, preview, autoLeft, insets.top, autoWidth, autoHeight);
  const { left, top, width, height } = manual ?? { left: autoLeft, top: insets.top, width: autoWidth, height: autoHeight };
  const rings = plot.kind === "doughnut", count = plot.series.length;
  const columns = rings ? 1 : Math.min(count, Math.max(1, Math.ceil(Math.sqrt(count * width / height))));
  const rows = rings ? 1 : Math.max(1, Math.ceil(count / columns));
  const cellWidth = width / columns, cellHeight = height / rows;
  const radius = Math.min(cellWidth, cellHeight) * (manual ? 0.5 : 0.46);
  const ringWidth = radius * (1 - (plot.holeRatio ?? 0.4)) / count;
  const values = preview.presentation.dataLabels;
  const labels = plot.categoryLabels ? (values ? "{b}\n{c}" : "{b}") : "{c}";
  return {
    series: plot.series.map((series, index) => {
      const outer = rings ? radius - ringWidth * index : radius;
      return {
        name: series.name, type: "pie", silent: true, emphasis: { disabled: true },
        ...(plot.firstSliceAngle !== undefined && { startAngle: 90 - plot.firstSliceAngle }),
        radius: rings ? [outer - ringWidth, outer] : radius,
        center: [left + cellWidth * ((rings ? 0 : index % columns) + 0.5),
          top + cellHeight * ((rings ? 0 : Math.floor(index / columns)) + 0.5)],
        label: plot.dataLabels ? {
          show: true, position: plot.dataLabels.position === "outside" ? "outside" : "inside", color: "#404040",
          formatter: (point: { dataIndex: number; name: string; value: number }) => composeSliceLabel(plot.dataLabels!, series, point)
        } : { show: values || plot.categoryLabels === true,
          position: plot.categoryLabels ? "outside" : "inside", formatter: labels,
          ...(plot.categoryLabels && { alignTo: "edge", edgeDistance: 8 }) },
        ...(!plot.dataLabels && plot.categoryLabels && { labelLayout: { hideOverlap: true }, labelLine: { length: 8, length2: 12 } }),
        data: series.values.flatMap((value, i) => value == null || value < 0 ? [] : [{
          name: series.categories[i], value, itemStyle: slicePaint(series, i, preview.style.palette[i % preview.style.palette.length], density)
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
