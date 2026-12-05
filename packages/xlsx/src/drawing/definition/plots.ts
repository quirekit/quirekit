import {
  maximumWorkbookChartSeries, workbookChartTickFormats, type WorkbookChartGrouping, type WorkbookChartType,
  type WorkbookChartValueAxis, type WorkbookChartValueScale
} from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import { children, isTrue, readIndex } from "../../opc/xml";
import { chartNamespace } from "../namespaces";
import { readCartesianAxisPairs } from "../presentation/cartesian/axes";
import { readScatterAxes, readScatterStyle } from "../presentation/cartesian/scatter";
import { chartChild, chartValue } from "../presentation/properties";
import type { XlsxChartDefinitionPlots, XlsxChartDefinitionSeries } from "./types";

const families = { lineChart: "line", areaChart: "area", pieChart: "pie", doughnutChart: "doughnut" } as const;

/** @param plot - Source drawing group. @returns Its regular chart family, when supported. */
function chartType(plot: Element): Exclude<WorkbookChartType, "combination"> | undefined {
  const family = plot.localName;
  if (family === "barChart") return chartValue(plot, "barDir") === "bar" ? "bar" : "column";
  return family && Object.hasOwn(families, family) ? families[family as keyof typeof families] : undefined;
}

/** @param plot - Source drawing group. @returns Workbook arrangement. */
function chartGrouping(plot: Element): WorkbookChartGrouping {
  const grouping = chartValue(plot, "grouping");
  return grouping === "stacked" || grouping === "percentStacked" ? grouping : "standard";
}

/** @param axis - Linked value axis from the original part. @returns Source-format scale settings understood by the model. */
function chartValueScale(axis: Element): WorkbookChartValueScale {
  const scaling = chartChild(axis, "scaling");
  const minimum = chartValue(scaling, "min"), maximum = chartValue(scaling, "max");
  const format = workbookChartTickFormats.find(code => code === chartChild(axis, "numFmt")?.getAttribute("formatCode"));
  return { ...(minimum && { min: Number(minimum) }), ...(maximum && { max: Number(maximum) }), ...(format && { format }) };
}

/** @param area - Source plot area. @returns Families, scale settings and source references in their global order. */
export function readChartPlots(area: Element): XlsxChartDefinitionPlots | undefined {
  const plots = children(area).filter(node => node.namespaceURI === chartNamespace && node.localName?.endsWith("Chart"));
  const first = plots[0];
  if (!first || plots.length > maximumWorkbookChartSeries) return;
  const grouping = chartGrouping(first);
  const dataLabels = isTrue(chartValue(chartChild(first, "dLbls"), "showVal"));
  if (plots.length === 1) {
    if (first.localName === "scatterChart") {
      const axes = readScatterAxes(area, first), scatterStyle = readScatterStyle(first);
      if (!axes || !scatterStyle) return;
      return { type: "scatter", grouping: "standard", scatterStyle, dataLabels,
        series: children(first, "ser").map(node => ({ node })),
        valueAxes: { horizontal: chartValueScale(axes.x), primary: chartValueScale(axes.y) } };
    }
    const type = chartType(first);
    if (type) return { type, grouping, dataLabels, series: children(first, "ser").map(node => ({ node })) };
    return;
  }

  const pairs = readCartesianAxisPairs(area, plots);
  if (!pairs) return;
  const byOrder: (XlsxChartDefinitionSeries | undefined)[] = [];
  const scales: Partial<Record<WorkbookChartValueAxis, WorkbookChartValueScale>> = {};
  const bound = new Map<WorkbookChartValueAxis, Element>();

  // Axis IDs are local to the chart. Series order is global, even when the file stores groups separately.
  for (const [index, plot] of plots.entries()) {
    const type = chartType(plot);
    const valueAxis = pairs[index]?.value;
    const position = chartValue(valueAxis, "axPos");
    const axis = position === "l" ? "primary" : position === "r" ? "secondary" : undefined;
    if (!valueAxis || !axis || (type !== "column" && type !== "line" && type !== "area")
      || chartGrouping(plot) !== grouping || (bound.has(axis) && bound.get(axis) !== valueAxis)) return;
    bound.set(axis, valueAxis);
    scales[axis] = chartValueScale(valueAxis);
    const nativeSeries = children(plot, "ser");
    if (!nativeSeries.length) return;
    for (const node of nativeSeries) {
      const order = readIndex(chartChild(node, "order"), "val");
      if (order === undefined || order >= maximumWorkbookChartSeries || byOrder[order]) return;
      byOrder[order] = { node, plot: { type, axis } };
    }
  }
  // An array hole would make a series' identity ambiguous when authoring again.
  const series = byOrder.filter((entry): entry is XlsxChartDefinitionSeries => entry !== undefined);
  if (series.length !== byOrder.length) return;
  return { type: "combination", grouping, dataLabels, series, valueAxes: scales };
}
