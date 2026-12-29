import type { ChartPreview, ChartPreviewPlot } from "@quirekit/chart";
import type { EChartsCoreOption } from "echarts/core";
import { chartPlotInsets } from "../presentation";
import { compilePreviewAxis } from "./axes";

/** @param preview - Shared frame. @param plot - Ordered stock prices. @returns A static price range plot. */
export function compileStockPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "stock" }>): EChartsCoreOption {
  return {
    ...statisticalAxes(preview, plot.categories),
    series: [{ type: "candlestick", silent: true, barMaxWidth: 24,
      itemStyle: { color: "#ffffff", color0: "#356BBC", borderColor: "#356BBC", borderColor0: "#356BBC" },
      data: plot.prices.map(price => price === null ? "-" : [price[0] ?? price[1], price[1], price[2], price[3]]) }]
  };
}

/** @param preview - Shared frame. @param plot - Source grid. @returns A continuous color plot consuming each finite grid value. */
export function compileHeatmapPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "heatmap" }>): EChartsCoreOption {
  let min = Infinity, max = -Infinity;
  const data = plot.series.flatMap((series, row) => series.values.flatMap((value, column) => {
    if (value === null) return [];
    min = Math.min(min, value); max = Math.max(max, value);
    return [[column, row, value]];
  }));
  return {
    ...statisticalAxes(preview, plot.categories),
    yAxis: compilePreviewAxis({ categories: plot.series.map(series => series.name), visible: true, gridlines: false }, false, 0),
    visualMap: { show: false, dimension: 2, min, max, inRange: { color: ["#eef5ff", "#6f9bd5", "#18427b"] } },
    legend: { show: false },
    series: [{ type: "heatmap", silent: true, data }]
  };
}

/** @param preview - Shared frame and colors. @param plot - Grouped boxes and real sample markers. @returns Static box options. */
export function compileBoxPreview(preview: ChartPreview, plot: Extract<ChartPreviewPlot, { kind: "boxplot" }>): EChartsCoreOption {
  const axes = statisticalAxes(preview, plot.categories);
  const count = plot.series.length;
  const band = (preview.extent.width - axes.grid.left - axes.grid.right) / plot.categories.length;
  const boxWidth = Math.min(32, band * 0.7 / count);
  // ECharts spreads the boxes of a category over 80% of its band whatever their width,
  // with gaps of 30% of a box share; the marks drawn as scatter points follow the same steps.
  const spread = band * 0.8 - 2, gap = spread / count * 0.3;
  const step = gap + (spread - gap * (count - 1)) / count;
  return {
    ...axes,
    series: plot.series.flatMap((series, index) => {
      const color = preview.style.palette[index % preview.style.palette.length];
      const symbolOffset = [(index - (count - 1) / 2) * step, 0];
      const medians = series.boxes.flatMap((box, category) => box ? [[category, box.extent[2]]] : []);
      const means = series.boxes.flatMap((box, category) => box?.mean === undefined ? [] : [[category, box.mean]]);
      const outliers = series.boxes.flatMap((box, category) => box?.outliers.map(value => [category, value]) ?? []);
      return [
        { name: series.name, type: "boxplot", silent: true, data: series.boxes.map(box => box?.extent ?? "-"),
          boxWidth: [boxWidth, boxWidth], itemStyle: { color, borderColor: color } },
        // The box and its lines share one color, so the median needs a line of its own.
        { type: "scatter", silent: true, data: medians, symbol: "rect", symbolSize: [boxWidth - 1, 1.5], symbolOffset, itemStyle: { color: "#ffffff" } },
        ...(means.length === 0 ? [] : [{ type: "scatter", silent: true, data: means, symbol: "diamond", symbolSize: 6,
          symbolOffset, itemStyle: { color: "#ffffff", borderColor: color, borderWidth: 1 } }]),
        ...(outliers.length === 0 ? [] : [{ type: "scatter", silent: true, data: outliers, symbolSize: 4,
          symbolOffset, itemStyle: { color } }])
      ];
    })
  };
}

/** @param preview - Chart presentation. @param categories - Overlay labels. @returns Common category/value Framing. */
export function statisticalAxes(preview: ChartPreview, categories: readonly string[]) {
  return { grid: chartPlotInsets(preview),
    xAxis: compilePreviewAxis({ categories, visible: preview.presentation.categoryAxis, gridlines: false }, true, 0),
    yAxis: compilePreviewAxis({ visible: preview.presentation.valueAxis, gridlines: preview.presentation.gridlines }, false, 0)
  };
}
