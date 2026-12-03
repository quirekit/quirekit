import type { ChartGrouping, ChartPreviewCategorySeries, ChartPreviewPlot } from "@quirekit/chart";
import type { Element } from "@xmldom/xmldom";
import { children, isTrue } from "../../../opc/xml";
import { chartCache, chartCategories, chartSeriesName, chartValues } from "../../cache";
import { chartNamespace } from "../../namespaces";
import { readChartPaint } from "../paint";
import { chartChild, chartSeriesInOrder, chartValue } from "../properties";
import { chartAxisPositions, readCartesianAxis, readCartesianAxisPairs } from "./axes";

const cartesianKinds = { barChart: "bar", lineChart: "line", areaChart: "area" } as const;

/** @param plot - Native Cartesian group. @returns Its neutral series kind when supported. */
function plotKind(plot: Element): ChartPreviewCategorySeries["kind"] | undefined {
  const name = plot.localName;
  return name && Object.hasOwn(cartesianKinds, name) ? cartesianKinds[name as keyof typeof cartesianKinds] : undefined;
}

/** @param plot - Native group. @returns Grouping policy for the renderer. */
function plotGrouping(plot: Element): ChartGrouping {
  const value = chartValue(plot, "grouping");
  return value === "stacked" || value === "percentStacked" ? value : "standard";
}

/** @param left - Existing category sequence. @param right - Incoming sequence.
 * @returns The longer sequence when they share the same category order. */
function mergeCategories(left: readonly string[] | undefined, right: readonly string[]): readonly string[] | undefined {
  if (!left) return right;
  const [shorter, longer] = left.length < right.length ? [left, right] : [right, left];
  return shorter.every((label, index) => label === longer[index]) ? longer : undefined;
}

/** @param native - Source series. @param plot - Its source plot. @param kind - Renderer series kind.
 * @param theme - Workbook theme palette. @returns Native presentation properties supported by the renderer. */
function seriesPresentation(native: Element, plot: Element, kind: ChartPreviewCategorySeries["kind"], theme: readonly string[]) {
  const paint = readChartPaint(chartChild(native, "spPr"), theme);
  const color = kind === "line" ? paint?.outline?.color : paint?.fill;
  const labels = chartValue(chartChild(native, "dLbls"), "showVal") ?? chartValue(chartChild(plot, "dLbls"), "showVal");
  const symbol = chartValue(chartChild(native, "marker"), "symbol");
  const plotMarker = chartValue(plot, "marker");
  return {
    ...(color && { color }), dataLabels: isTrue(labels),
    markers: kind === "line" && (symbol ? symbol !== "none" : plotMarker == null || isTrue(plotMarker)),
    smooth: isTrue(chartValue(native, "smooth") ?? chartValue(plot, "smooth"))
  };
}

/** @param area - Native plot area. @param plots - Its chart groups in source order.
 * @param blanks - Source missing point policy. @param theme - Workbook theme colors.
 * @returns The bound categorical chart, or null for an unsafe or unmodeled combination. */
export function readCartesianPreview(area: Element, plots: readonly Element[], blanks: string | null | undefined,
  theme: readonly string[]): Extract<ChartPreviewPlot, { kind: "cartesian" }> | null {
  const pairs = readCartesianAxisPairs(area, plots);
  if (!pairs) return null;
  const categoryNodes = [...new Set(pairs.map(pair => pair.category))];
  const valueNodes = [...new Set(pairs.map(pair => pair.value))];
  const horizontal = chartValue(plots[0], "barDir") === "bar";
  const combination = plots.length > 1;
  if (categoryNodes.length > 2 || valueNodes.length > 2) return null;
  if (combination && (categoryNodes.some(node => node?.localName === "dateAx")
    || valueNodes.some(node => chartChild(chartChild(node, "scaling"), "logBase")))) return null;

  const seriesByNode = new Map<Element, ChartPreviewCategorySeries>();
  const labelsByAxis: (readonly string[] | undefined)[] = [];
  const pointsByAxis: number[] = [];
  const percentByAxis: (boolean | undefined)[] = [];

  // Build a common category sequence inside each bound axis; each plot retains its own stack.
  for (const [group, plot] of plots.entries()) {
    const kind = plotKind(plot);
    if (!kind || (kind === "bar" && chartValue(plot, "barDir") === "bar") !== horizontal) return null;
    const categoryIndex = categoryNodes.indexOf(pairs[group]!.category);
    const valueIndex = valueNodes.indexOf(pairs[group]!.value);
    const grouping = plotGrouping(plot);
    const percent = grouping === "percentStacked";
    if (percentByAxis[valueIndex] !== undefined && percentByAxis[valueIndex] !== percent) return null;
    percentByAxis[valueIndex] = percent;

    const nativeSeries = children(plot, "ser").filter(node => node.namespaceURI === chartNamespace);
    if (!nativeSeries.length) return null;
    for (const native of nativeSeries) {
      const values = chartValues(native, blanks === "zero");
      const cache = chartCache(chartChild(native, "cat"));
      if (!cache || !values?.length) return null;
      pointsByAxis[categoryIndex] = Math.max(pointsByAxis[categoryIndex] ?? 0, values.length);
      if (cache.length) {
        const labels = mergeCategories(labelsByAxis[categoryIndex], chartCategories(cache, cache.length));
        if (!labels) return null;
        labelsByAxis[categoryIndex] = labels;
      }

      seriesByNode.set(native, {
        name: chartSeriesName(native), values, kind, group, grouping, horizontal, connectNulls: blanks === "span",
        xAxis: horizontal ? valueIndex : categoryIndex, yAxis: horizontal ? categoryIndex : valueIndex,
        ...seriesPresentation(native, plot, kind, theme)
      });
    }
  }

  const series = chartSeriesInOrder([...seriesByNode.keys()]).map(node => seriesByNode.get(node)!);
  if (series.every(item => item.values.every(value => value === null))) return null;

  const categoryPositions = chartAxisPositions(categoryNodes, !horizontal);
  const valuePositions = chartAxisPositions(valueNodes, horizontal);
  const categoryAxes = categoryNodes.map((node, index) =>
    readCartesianAxis(node, categoryPositions[index], chartCategories(labelsByAxis[index] ?? [], pointsByAxis[index]!), false, combination));
  const valueAxes = valueNodes.map((node, index) =>
    readCartesianAxis(node, valuePositions[index], undefined, percentByAxis[index] === true, combination));
  return { kind: "cartesian", xAxes: horizontal ? valueAxes : categoryAxes, yAxes: horizontal ? categoryAxes : valueAxes, series };
}
