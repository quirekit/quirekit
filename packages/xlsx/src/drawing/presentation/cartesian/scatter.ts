import type { ChartPreviewPlot, ChartPreviewPointSeries } from "@quirekit/chart";
import { workbookChartScatterStyles, workbookScatterAppearance } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { children, isTrue, readIndex } from "../../../opc/xml";
import { chartNumericCache, chartSeriesName } from "../../cache";
import { chartNamespace } from "../../namespaces";
import { readChartPaint } from "../paint";
import { chartChild, chartPosition, chartSeriesInOrder, chartValue } from "../properties";
import { readCartesianAxis } from "./axes";

/** @param area - Native plot area. @param plot - Scatter plot binding.
 * @returns The two explicitly linked numeric coordinate systems. */
export function readScatterAxes(area: Element, plot: Element) {
  const ids = children(plot, "axId").map(axis => readIndex(axis, "val"));
  if (ids.length !== 2 || ids.includes(undefined) || ids[0] === ids[1]) return;
  const axes = children(area, "valAx").filter(axis => axis.namespaceURI === chartNamespace && ids.includes(readIndex(chartChild(axis, "axId"), "val")));
  if (axes.length !== 2 || axes.some(axis => chartChild(chartChild(axis, "scaling"), "logBase"))) return;
  const definitions = axes.map(axis => readIndex(chartChild(axis, "axId"), "val"));
  if (definitions[0] === definitions[1] || axes.some((axis, index) => {
    const cross = readIndex(chartChild(axis, "crossAx"), "val");
    return cross !== undefined && cross !== definitions[1 - index];
  })) return;
  const x = axes.find(axis => ["b", "t"].includes(chartValue(axis, "axPos") ?? ""));
  const y = axes.find(axis => ["l", "r"].includes(chartValue(axis, "axPos") ?? ""));
  if (x && y) return { x, y };
}

/** @param plot - Native scatter plot. @returns Recognized plot-wide line and point style. */
export function readScatterStyle(plot: Element) {
  const style = chartValue(plot, "scatterStyle");
  return workbookChartScatterStyles.find(item => item === style);
}

/** @param area - Native plot area. @param plot - Scatter plot. @param blanks - Native policy on incomplete points.
 * @param theme - Source workbook palette. @returns Projected numeric chart or null if its axes cannot be interpreted. */
export function readScatterPreview(area: Element, plot: Element, blanks: string | null | undefined,
  theme: readonly string[]): ChartPreviewPlot | null {
  const axes = readScatterAxes(area, plot);
  if (!axes) return null;
  const base = workbookScatterAppearance(readScatterStyle(plot));
  const series: ChartPreviewPointSeries[] = [];
  for (const member of chartSeriesInOrder(children(plot, "ser"))) {
    if (member.namespaceURI !== chartNamespace) continue;
    const xHolder = chartChild(member, "xVal");
    const xCache = xHolder && chartNumericCache(xHolder);
    const yCache = chartNumericCache(chartChild(member, "yVal"));
    if (xCache === null || yCache === null || !yCache.length) return null;
    const points = yCache.map((value, index) => {
      const x = xCache ? xCache[index] : index + 1;
      const y = value === null && blanks === "zero" ? 0 : value;
      return x == null || y === null ? null : [x, y] as const;
    });
    const marker = chartChild(member, "marker");
    const symbol = chartValue(marker, "symbol");
    const paint = readChartPaint(chartChild(member, "spPr"), theme);
    const markerPaint = readChartPaint(chartChild(marker, "spPr"), theme);
    const color = paint?.outline?.color ?? markerPaint?.fill;
    const smooth = chartValue(member, "smooth");
    const line = paint?.outline === null ? "none" : smooth == null ? base.line : isTrue(smooth) ? "smooth"
      : base.line === "none" ? "none" : "straight";
    const labels = chartChild(member, "dLbls") ?? chartChild(plot, "dLbls");
    series.push({ name: chartSeriesName(member), kind: "scatter", xAxis: 0, yAxis: 0,
      points, line, markers: symbol ? symbol !== "none" : base.markers, bubbleScale: 1, bubbleArea: false,
      connectNulls: blanks === "span", dataLabels: isTrue(chartValue(labels, "showVal")),
      ...(typeof color === "string" && { color }) });
  }
  if (!series.length) return null;
  return { kind: "cartesian", series,
    xAxes: [readCartesianAxis(axes.x, chartPosition(axes.x, "axPos"), undefined, false, true)],
    yAxes: [readCartesianAxis(axes.y, chartPosition(axes.y, "axPos"), undefined, false, true)] };
}
