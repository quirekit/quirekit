import type { Element } from "@xmldom/xmldom";
import { copyWorkbookChart, workbookRangeSize, type WorkbookChart, type WorkbookDrawingAnchor } from "@quirekit/workbook";
import { child, isTrue, parsePart, rootOf } from "../../opc/xml";
import { chartTitleText } from "../chart";
import { chartNamespace } from "../namespaces";
import { readChartRange } from "../sources";
import { writeChartSpace } from "../write/chart";
import { readChartPlots } from "./plots";
import { chartShape } from "./shape";

const legends = { l: "left", t: "top", r: "right", b: "bottom" } as const;

/**
 * Reads a re-authorable chart. The structural comparison keeps richer native
 * layouts in the retained file when rebuilding them would remove information.
 * @param space - Native ChartML part.
 * @param id - Portable drawing identity.
 * @param anchor - Parsed worksheet placement.
 * @param sheets - Worksheet identities by lowercase names.
 * @returns Chart definition when its native structure maps to the writable model.
 */
export function readXlsxChartDefinition(space: Element, id: string, anchor: WorkbookDrawingAnchor, sheets: ReadonlyMap<string, string>): WorkbookChart | undefined {
  const chart = child(space, "chart");
  const area = chart && child(chart, "plotArea");
  if (!chart || !area) return;
  const plots = readChartPlots(area);
  if (!plots) return;
  const { type, grouping, valueAxes, scatterStyle, dataLabels } = plots;
  const blank = child(chart, "dispBlanksAs")?.getAttribute("val");
  const legend = legends[child(child(chart, "legend") ?? chart, "legendPos")?.getAttribute("val") as keyof typeof legends] ?? "none";

  /** @param holder - Native category, value or name holder. @param kind - Expected range formula wrapper. @returns Resolved local range if present. */
  function reference(holder: Element | undefined, kind: "numRef" | "strRef") {
    const ref = holder && child(holder, kind);
    const formula = ref && child(ref, "f")?.textContent;
    return formula ? readChartRange(formula, anchor.sheetId, sheets) ?? undefined : undefined;
  }

  const first = plots.series[0]?.node;
  const categories = reference(first && child(first, "cat"), "strRef");
  const series = [];
  for (const { node: member, plot } of plots.series) {
    if (JSON.stringify(reference(child(member, "cat"), "strRef")) !== JSON.stringify(categories)) return;
    const values = reference(child(member, type === "scatter" ? "yVal" : "val"), "numRef");
    const xHolder = type === "scatter" ? child(member, "xVal") : undefined;
    const xValues = reference(xHolder, "numRef");
    const tx = child(member, "tx");
    const label = reference(tx, "strRef");
    if (!values || (xHolder && !xValues) || (label && workbookRangeSize(label) !== 1)) return;
    const name = tx && child(tx, "v")?.textContent;
    series.push({ values, ...(xValues && { xValues }), ...(plot && { plot }), ...(label && { nameCell: { sheetId: label.sheetId, row: label.startRow, column: label.startColumn } }),
      ...(name !== null && name !== undefined && { name }) });
  }
  try {
    const value = copyWorkbookChart({ id, anchor, type, grouping,
      title: chartTitleText(child(chart, "title")), legend,
      dataLabels, ...(scatterStyle && { scatterStyle }), ...(valueAxes && { valueAxes }),
      blankPolicy: blank === "zero" || blank === "span" ? blank : "gap",
      showHidden: !isTrue(child(chart, "plotVisOnly")?.getAttribute("val")),
      binding: { categories, series }
    });
    const names = new Map([...sheets].map(([name, sheetId]) => [sheetId, name]));
    const data = { categories: [], hasFormula: false, series: series.map(item => ({ name: item.name ?? "", values: [] })) };
    const serialized = rootOf(parsePart(writeChartSpace(value, data, names), "chart.xml"), chartNamespace, "chartSpace");
    if (JSON.stringify(chartShape(serialized)) === JSON.stringify(chartShape(space))) return value;
  } catch { /* The original part remains available without replacing unmodeled fields. */ }
}
