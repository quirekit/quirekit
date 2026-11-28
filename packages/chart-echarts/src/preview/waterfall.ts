import type { ChartPreview, ChartPreviewPlot } from "@quirekit/chart";
import type { CustomSeriesOption } from "echarts/charts";
import type { EChartsCoreOption } from "echarts/core";
import { statisticalAxes } from "./statistical";

/**
 * Draws signed intervals directly, including intervals crossing zero.
 * @param preview - Shared frame and label presentation.
 * @param plot - Source category positions and cumulative numeric endpoints.
 * @returns A static waterfall using one absolute scale.
 */
export function compileWaterfallPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "waterfall" }>): EChartsCoreOption {
  const names = ["Increase", "Decrease", "Total"];
  const colors = names.map((_, index) => preview.style.palette[index % preview.style.palette.length] ?? "#356BBC");
  const items: number[][][] = names.map(() => []);
  /**
   * @param _params - Renderer context for this data point.
   * @param api - Category and value coordinate conversions.
   * @returns Column, labels and connector in chart coordinates.
   */
  const renderItem: NonNullable<CustomSeriesOption["renderItem"]> = (_params, api) => {
    const index = Number(api.value(0)), point = plot.points[index];
    if (point == null) return;
    const [from, to, total] = point;
    const [x, y0] = api.coord([index, from]), [, y1] = api.coord([index, to]);
    if (x === undefined || y0 === undefined || y1 === undefined) return;
    const bandSize = api.size?.([1, 0]);
    const width = Math.min(48, (Array.isArray(bandSize) ? bandSize[0]! : 24) * 0.62);
    const next = plot.points[index + 1];
    const nextX = next == null ? undefined : api.coord([index + 1, to])[0];
    const fill = colors[total ? 2 : to < from ? 1 : 0]!;
    return { type: "group", children: [
      ...(plot.connectors && nextX !== undefined ? [{
        type: "line" as const, shape: { x1: x + width / 2, y1, x2: nextX - width / 2, y2: y1 },
        style: { stroke: "#a5acb4", lineWidth: 1 }
      }] : []),
      { type: "rect", shape: { x: x - width / 2, y: Math.min(y0, y1), width, height: Math.max(1, Math.abs(y0 - y1)) },
        style: { fill } },
      ...(preview.presentation.dataLabels ? [{
        type: "text" as const, style: { x, y: y1 + (to < from ? 5 : -5), text: String(to - from),
          align: "center" as const, verticalAlign: to < from ? "top" as const : "bottom" as const, fill: "#333333" }
      }] : [])
    ] };
  };
  for (const [index, point] of plot.points.entries()) {
    if (point === null) continue;
    const [from, to, total] = point;
    items[total ? 2 : to < from ? 1 : 0]!.push([index, from, to]);
  }
  return {
    ...statisticalAxes(preview, plot.categories),
    // Auto-scaled bars stay in the grid; data labels may use the surrounding plot insets.
    series: names.map((name, index) => ({ name, type: "custom", silent: true,
      itemStyle: { color: colors[index] }, encode: { x: 0, y: [1, 2] }, renderItem, data: items[index] }))
  };
}
