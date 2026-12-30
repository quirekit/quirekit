import type { Element } from "@xmldom/xmldom";
import { chartStockPrices, type ChartPreviewPlot } from "@quirekit/chart";
import type { XlsxChart } from "../types";
import { child, children, isTrue, readIndex } from "../opc/xml";
import { chartCache, chartCategories, chartSeriesName, chartValues } from "./cache";
import { chartNamespace } from "./namespaces";
import { readCartesianPreview } from "./presentation/cartesian/plot";
import { readScatterPreview } from "./presentation/cartesian/scatter";
import { readChartPlotLayout } from "./presentation/layout";
import { readChartPaint, readCircularSeriesPaint } from "./presentation/paint";
import { chartChild, chartPosition, chartSeriesInOrder, chartValue } from "./presentation/properties";
import { readChartSources } from "./sources";

const maximumSeries = 16;

/** @param title - Optional native title. @returns Plain text from the authored title. */
export function chartTitleText(title: Element | undefined): string {
  const holder = title && child(title, "tx");
  const rich = holder && child(holder, "rich");
  if (!rich) return chartCache(holder)?.[0] ?? "";
  return children(rich, "p").map(p => children(p, "r").map(r => child(r, "t")?.textContent ?? "").join("")).join("\n");
}

/** @param plot - Native pie or doughnut. @param area - Source plot area. @param nativeSeries - Drawing group members.
 * @param zero - Whether blanks are zero. @param theme - Source workbook colors.
 * @returns A preview of the circular cache and its source paint. */
function readCircularPreview(plot: Element, area: Element, nativeSeries: readonly Element[], zero: boolean,
  theme: readonly string[]): ChartPreviewPlot | null {
  const series = [];
  for (const native of nativeSeries) {
    const values = chartValues(native, zero);
    const cache = chartCache(chartChild(native, "cat"));
    if (!cache || !values?.length || !values.some(value => value !== null)) return null;
    series.push({
      name: chartSeriesName(native), values, categories: chartCategories(cache, values.length),
      ...readCircularSeriesPaint(native, theme, values.length)
    });
  }
  const labels = chartChild(plot, "dLbls") ?? chartChild(nativeSeries[0], "dLbls");
  const size = readIndex(chartChild(plot, "holeSize"), "val");
  const firstSliceAngle = readIndex(chartChild(plot, "firstSliceAng"), "val");
  const layout = readChartPlotLayout(area);
  return {
    kind: plot.localName === "pieChart" ? "pie" : "doughnut", series,
    categoryLabels: isTrue(chartValue(labels, "showCatName")),
    ...(size !== undefined && size >= 10 && size <= 90 && { holeRatio: size / 100 }),
    ...(firstSliceAngle !== undefined && firstSliceAngle <= 360 && { firstSliceAngle }),
    ...(layout && { layout })
  };
}

/**
 * @param kind - Conventional statistical plot element name.
 * @param series - Cached series in the workbook's declared order.
 * @param zero - Whether empty cells in the surface grid are zero.
 * @returns Chart data preserving source column indexes and gaps.
 */
function readStatisticalPreview(kind: string, series: readonly Element[], zero: boolean): ChartPreviewPlot | null {
  const stock = kind === "stockChart";
  const cache = chartCache(chartChild(series[0], "cat"));
  if (!cache) return null;
  const rows = [];
  for (const native of series) {
    const values = chartValues(native, !stock && zero);
    if (!values) return null;
    rows.push({ values, name: chartSeriesName(native) });
  }
  if (stock) {
    const prices = chartStockPrices(rows.map(row => row.values));
    if (!prices?.some(Boolean)) return null;
    return { kind: "stock", prices, categories: chartCategories(cache, prices.length) };
  }
  if (!rows.some(row => row.values.some(value => value !== null))) return null;
  return { kind: "heatmap", series: rows, categories: chartCategories(cache, Math.max(...rows.map(row => row.values.length))) };
}

/** @param chart - Conventional 2D chart space. @param id - Chart part's identity. @param theme - Workbook's theme palette.
 * @param sheetId - Worksheet owning the drawing. @param sheets - Workbook sheet IDs by name.
 * @returns Static chart data and its local sheet references. */
export function readChart(chart: Element, id: string, theme: readonly string[], sheetId: string,
  sheets: ReadonlyMap<string, string>): Omit<XlsxChart, "anchor"> | null {
  const content = chartChild(chart, "chart");
  const area = chartChild(content, "plotArea");
  if (!content || !area) return null;
  const plots = children(area).filter(node => node.namespaceURI === chartNamespace && node.localName?.endsWith("Chart"));
  const first = plots[0];
  if (!first || plots.length > maximumSeries) return null;
  const nativeSeries = plots.flatMap(plot => children(plot, "ser").filter(node => node.namespaceURI === chartNamespace));
  if (!nativeSeries.length || nativeSeries.length > maximumSeries) return null;

  const circular = first.localName === "pieChart" || first.localName === "doughnutChart";
  const blanks = chartValue(content, "dispBlanksAs");
  const statistical = plots.length === 1 && ["stockChart", "surfaceChart", "surface3DChart"].includes(first.localName ?? "");
  const ordered = chartSeriesInOrder(nativeSeries);
  const plot = statistical ? readStatisticalPreview(first.localName!, ordered, blanks === "zero")
    : circular && plots.length === 1 ? readCircularPreview(first, area, nativeSeries, blanks === "zero", theme)
    : first.localName === "scatterChart" && plots.length === 1 ? readScatterPreview(area, first, blanks, theme)
      : readCartesianPreview(area, plots, blanks, theme);
  if (!plot) return null;
  const labels = chartChild(first, "dLbls") ?? chartChild(nativeSeries[0], "dLbls");
  const frame = readChartPaint(chartChild(chart, "spPr"), theme);
  const legend = chartChild(content, "legend");
  const axes = plot.kind === "cartesian" ? [...plot.xAxes, ...plot.yAxes] : [];
  const categories = chartChild(area, "catAx") ?? chartChild(area, "dateAx");
  const values = chartChild(area, "valAx");
  return {
    sources: readChartSources(ordered, sheetId, sheets),
    preview: {
      id, revision: 0, plot, ...(frame && { frame }), style: { presetId: "simple-1", palette: theme.slice(4, 10), fontRole: "body" },
      presentation: {
        title: chartTitleText(chartChild(content, "title")), legend: legend ? chartPosition(legend, "legendPos") ?? "right" : "none",
        dataLabels: isTrue(chartValue(labels, "showVal")),
        categoryAxis: statistical ? !isTrue(chartValue(categories, "delete")) : axes.some(axis => axis.categories !== undefined && axis.visible),
        valueAxis: statistical ? !isTrue(chartValue(values, "delete")) : axes.some(axis => axis.categories === undefined && axis.visible),
        gridlines: statistical ? Boolean(chartChild(values, "majorGridlines")) : axes.some(axis => axis.categories === undefined && axis.gridlines)
      }
    }
  };
}
