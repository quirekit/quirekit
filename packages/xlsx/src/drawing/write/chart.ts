import { strToU8 } from "fflate";
import {
  isCircularWorkbookChart, workbookCombinationPlotGroups, type WorkbookChart, type WorkbookChartData,
  type WorkbookChartType, type WorkbookChartValueAxis
} from "@quirekit/workbook";
import { chartNamespace, drawingMainNamespace } from "../namespaces";
import { chartAxisReferences, writeChartAxes, writeScatterAxes } from "./axes";
import { chartSeriesXml } from "./series";
import { chartValue as c, chartXmlText } from "./text";

/** @param title - Authored plain text. @returns Native rich-text title with a paragraph per line. */
function titleXml(title: string): string {
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/>${title.split("\n").map(line =>
    `<a:p><a:r><a:t xml:space="preserve">${chartXmlText(line)}</a:t></a:r></a:p>`).join("")}</c:rich></c:tx><c:layout/>${c("overlay", false)}</c:title>`;
}

/** @param chart - Shared chart options. @param type - Native drawing group family. @param series - Its series records.
 * @param axis - Value scale used by the group. @returns Native plot with a reference to its axes. */
function plotXml(chart: WorkbookChart, type: Exclude<WorkbookChartType, "combination">, series: string, axis: WorkbookChartValueAxis): string {
  const circular = isCircularWorkbookChart(type);
  const bars = type === "column" || type === "bar";
  const family = bars ? "bar" : type;
  const grouping = bars && chart.grouping === "standard" ? "clustered" : chart.grouping;
  const labels = chart.dataLabels ? `<c:dLbls>${c("showLegendKey", false)}${c("showVal", true)}${c("showCatName", circular)}${c("showSerName", false)}${c("showPercent", false)}</c:dLbls>` : "";
  if (type === "scatter") return `<c:scatterChart>${c("scatterStyle", chart.scatterStyle ?? "marker")}${c("varyColors", false)}${series}${labels}${chartAxisReferences(axis)}</c:scatterChart>`;
  const kind = bars ? c("barDir", type === "bar" ? "bar" : "col") : "";
  const options = circular ? c("firstSliceAng", 0) + (type === "doughnut" ? c("holeSize", 50) : "")
    : bars ? c("gapWidth", 150) + (chart.grouping !== "standard" ? c("overlap", 100) : "") : "";
  return `<c:${family}Chart>${kind}${circular ? "" : c("grouping", grouping)}${c("varyColors", circular)}${series}${labels}${options}${circular ? "" : chartAxisReferences(axis)}</c:${family}Chart>`;
}

/** @param chart - Native chart definition. @param data - Completed worksheet calculation. @param names - Sheet names.
 * @returns Plot groups followed by their referenced axis declarations. */
function plotAreaXml(chart: WorkbookChart, data: WorkbookChartData, names: ReadonlyMap<string, string>): string {
  const { type, grouping, valueAxes } = chart;
  if (type !== "combination") {
    const plot = plotXml(chart, type, chartSeriesXml(chart, data, names, type), "primary");
    if (type === "scatter") return plot + writeScatterAxes(valueAxes?.horizontal, valueAxes?.primary);
    const scale = grouping === "percentStacked" ? { format: "0%" as const } : undefined;
    return plot + (isCircularWorkbookChart(type) ? "" : writeChartAxes("primary", type === "bar", scale));
  }
  // Plot groups own the physical XML order. Series indices still address the whole chart.
  const groups = workbookCombinationPlotGroups(chart.binding.series);
  const plots = groups.map(({ type, axis, seriesIndices }) => plotXml(chart, type,
    chartSeriesXml(chart, data, names, type, seriesIndices), axis)).join("");
  const secondary = groups.some(group => group.axis === "secondary");
  return plots + writeChartAxes("primary", false, valueAxes?.primary)
    + (secondary ? writeChartAxes("secondary", false, valueAxes?.secondary) : "");
}

/** @param chart - Committed worksheet chart. @param data - Calculated chart data in the saved revision.
 * @param names - Current worksheet names. @returns Independently editable native ChartML document. */
export function writeChartSpace(chart: WorkbookChart, data: WorkbookChartData, names: ReadonlyMap<string, string>): Uint8Array {
  const plot = plotAreaXml(chart, data, names);
  const title = chart.title ? titleXml(chart.title) : c("autoTitleDeleted", true);
  const legend = chart.legend === "none" ? "" : `<c:legend>${c("legendPos", chart.legend[0]!)}<c:layout/>${c("overlay", false)}</c:legend>`;
  return strToU8(`<c:chartSpace xmlns:c="${chartNamespace}" xmlns:a="${drawingMainNamespace}"><c:chart>${title}<c:plotArea><c:layout/>${plot}</c:plotArea>${legend}${c("plotVisOnly", !chart.showHidden)}${c("dispBlanksAs", chart.blankPolicy)}${c("showDLblsOverMax", false)}</c:chart></c:chartSpace>`);
}
