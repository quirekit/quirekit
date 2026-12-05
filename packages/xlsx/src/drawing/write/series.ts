import { workbookChartPalette, workbookScatterAppearance, type WorkbookChart, type WorkbookChartData, type WorkbookChartType } from "@quirekit/workbook";
import { emuPerCssPixel } from "../namespaces";
import { chartFormula, chartValue, chartXmlText } from "./text";

/** @param values - Indexed points including blanks. @returns Cache records retaining gap indexes. */
function points(values: readonly (string | number | null)[]): string {
  return chartValue("ptCount", values.length) + values.map((value, index) =>
    value === null ? "" : `<c:pt idx="${index}"><c:v>${chartXmlText(String(value))}</c:v></c:pt>`).join("");
}

/** @param formula - Absolute local reference. @param values - Known values in that vector. @returns Native string reference. */
function stringReference(formula: string, values: readonly string[]): string {
  return `<c:strRef><c:f>${chartXmlText(formula)}</c:f><c:strCache>${points(values)}</c:strCache></c:strRef>`;
}

/** @param formula - Absolute worksheet reference. @param values - Numeric cache retaining holes.
 * @returns Reference and its computed native cache. */
function numericReference(formula: string, values: readonly (number | null)[]): string {
  return `<c:numRef><c:f>${chartXmlText(formula)}</c:f><c:numCache><c:formatCode>General</c:formatCode>${points(values)}</c:numCache></c:numRef>`;
}

/** @param type - Assigned plot shape. @param index - Global series index. @returns Native default paint independent of the theme. */
function combinationSeriesPaint(type: WorkbookChartType, index: number): string {
  const color = workbookChartPalette[index % workbookChartPalette.length]!.slice(1);
  const fill = `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`;
  return `<c:spPr>${type === "line" ? `<a:ln w="${2 * emuPerCssPixel}">${fill}</a:ln>` : fill}</c:spPr>`;
}

/** @param chart - Native chart and bindings. @param data - Values at the saved revision. @param names - Sheet names by ID.
 * @param type - Shape assigned to this plot. @param indices - Ordered indices of the series in this plot.
 * @returns Ordered ChartML series with aligned category and numeric caches. */
export function chartSeriesXml(chart: WorkbookChart, data: WorkbookChartData, names: ReadonlyMap<string, string>,
  type: WorkbookChartType, indices: readonly number[] = chart.binding.series.map((_, index) => index)): string {
  const categories = chart.binding.categories
    ? `<c:cat>${stringReference(chartFormula(chart.binding.categories, names), data.categories)}</c:cat>` : "";
  return indices.map(index => {
    const { name, nameCell, values, xValues } = chart.binding.series[index]!;
    const current = data.series[index]!;
    const title = nameCell ? stringReference(chartFormula({
      sheetId: nameCell.sheetId, startRow: nameCell.row, endRow: nameCell.row,
      startColumn: nameCell.column, endColumn: nameCell.column
    }, names), [current.name]) : `<c:v>${chartXmlText(name ?? current.name)}</c:v>`;
    const value = numericReference(chartFormula(values, names), current.values);
    const head = chartValue("idx", index) + chartValue("order", index) + `<c:tx>${title}</c:tx>`;
    if (type === "scatter") {
      const appearance = workbookScatterAppearance(chart.scatterStyle);
      const paint = appearance.line === "none" ? "<c:spPr><a:ln><a:noFill/></a:ln></c:spPr>" : combinationSeriesPaint("line", index);
      const marker = `<c:marker>${chartValue("symbol", appearance.markers ? "circle" : "none")}</c:marker>`;
      const x = xValues ? `<c:xVal>${numericReference(chartFormula(xValues, names), current.xValues ?? [])}</c:xVal>` : "";
      return `<c:ser>${head}${paint}${marker}${x}<c:yVal>${value}</c:yVal>${chartValue("smooth", appearance.line === "smooth")}</c:ser>`;
    }
    const marker = type === "line" ? `<c:marker>${chartValue("symbol", "none")}</c:marker>` : "";
    const paint = chart.type === "combination" ? combinationSeriesPaint(type, index) : "";
    const smooth = chart.type === "combination" && type === "line" ? chartValue("smooth", false) : "";
    return `<c:ser>${head}${paint}${marker}${categories}<c:val>${value}</c:val>${smooth}</c:ser>`;
  }).join("");
}
