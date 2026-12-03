import type { ChartPreviewPaint, ChartPreviewPieSeries } from "@quirekit/chart";
import type { Element } from "@xmldom/xmldom";
import { child, children, readIndex } from "../../opc/xml";
import { drawingThemeColor } from "../../styles/color";
import { chartNamespace, drawingMainNamespace } from "../namespaces";

/** @param node - Native DrawingML shape or line properties. @param name - Direct drawing child.
 * @returns The requested member in the DrawingML namespace. */
function drawingChild(node: Element, name: string): Element | undefined {
  return children(node, name).find(element => element.namespaceURI === drawingMainNamespace);
}

/** @param node - Shape or outline properties. @param theme - Resolved workbook colors.
 * @returns Explicit solid paint or transparency, if representable. */
function drawingFill(node: Element, theme: readonly string[]): string | null | undefined {
  if (drawingChild(node, "noFill")) return null;
  const solid = drawingChild(node, "solidFill");
  if (!solid) return;
  const color = children(solid)[0];
  if (!color || color.namespaceURI !== drawingMainNamespace || children(color).length) return;
  const value = color.getAttribute("val");
  if (!value) return;
  if (color.localName === "schemeClr") return drawingThemeColor(theme, value);
  if (color.localName === "srgbClr" && /^[a-f\d]{6}$/iu.test(value)) return "#" + value.toUpperCase();
}

/** @param shape - ChartML shape properties. @param theme - Resolved workbook colors.
 * @returns The explicitly authored solid or transparent components. */
export function readChartPaint(shape: Element | undefined, theme: readonly string[]): ChartPreviewPaint | undefined {
  if (shape?.namespaceURI !== chartNamespace) return;
  const fill = drawingFill(shape, theme);
  const line = drawingChild(shape, "ln");
  const color = line && drawingFill(line, theme);
  const dash = line && drawingChild(line, "prstDash")?.getAttribute("val");
  const emu = readIndex(line, "w");
  const outline = color === null ? null : color && (!dash || dash === "solid") && line && !drawingChild(line, "custDash")
    ? { color, width: (emu ?? 0) / 9525 } : undefined;
  if (fill === undefined && outline === undefined) return;
  return { ...(fill !== undefined && { fill }), ...(outline !== undefined && { outline }) };
}

/** @param series - Original pie or doughnut series. @param theme - Resolved workbook colors.
 * @param count - Validated value count. @returns Explicit series and slice paint on the cached data. */
export function readCircularSeriesPaint(series: Element, theme: readonly string[], count: number): Pick<ChartPreviewPieSeries, "paint" | "points"> {
  const paint = readChartPaint(child(series, "spPr"), theme);
  const points: Record<number, ChartPreviewPaint> = {};
  let styled = false;
  for (const node of children(series, "dPt")) {
    if (node.namespaceURI !== chartNamespace) continue;
    const index = readIndex(child(node, "idx"), "val");
    if (index === undefined || index >= count) continue;
    const point = readChartPaint(child(node, "spPr"), theme);
    if (point) { points[index] = point; styled = true; }
  }
  return { ...(paint && { paint }), ...(styled && { points }) };
}
