import type { Document, Element } from "@xmldom/xmldom";
import { isWorkbookFilterColor, maximumWorkbookFilterColors, workbookFilterColors, type WorkbookColorFilterRule,
  type WorkbookFilterColorSource } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { children, readIndex, spreadNs } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";
import { readXlsxDifferential, xlsxColorDifferential, xlsxDifferentialColor } from "../../styles/differential";
import type { XlsxDifferentialStyle } from "../../styles/types";

const colorsNamespace = "urn:quirekit:spreadsheet:filter-colors:1";

/** @param node - Native colorFilter element. @param styles - Differential styles addressed by dxfId.
 * @param wpsFontFill - Whether the producer can use a fill record to carry a font filter's color.
 * @returns A supported single color criterion. */
function readColor(node: Element, styles: readonly (XlsxDifferentialStyle | undefined)[], wpsFontFill = false) {
  if (node.namespaceURI !== spreadNs || node.localName !== "colorFilter" || !hasKnownAttributes(node, ["dxfId", "cellColor"])
    || !hasKnownChildren(node, [])) return;
  const flag = node.getAttribute("cellColor");
  if (node.hasAttribute("cellColor") && !["0", "1", "true", "false"].includes(flag ?? "")) return;
  const source: WorkbookFilterColorSource = flag === "0" || flag === "false" ? "font" : "fill";
  const style = styles[readIndex(node, "dxfId") ?? -1];
  // WPS writes the selected font color as the only RGB fill, with cellColor false to identify the channel.
  const color = xlsxDifferentialColor(style, source, wpsFontFill);
  if (color !== undefined) return { source, color };
}

/** @param record - QuireKit extension. @param source - Color channel declared by the standard criterion.
 * @returns Color choices from the same channel. */
function readPortableColors(record: Element, source: WorkbookFilterColorSource): readonly (string | null)[] | undefined {
  if (record.getAttribute("uri") !== colorsNamespace || !hasKnownAttributes(record, ["uri"])
    || !hasKnownChildren(record, ["colors"], colorsNamespace)) return;
  const payload = children(record)[0];
  if (!payload || !hasKnownAttributes(payload, ["source", "values"]) || !hasKnownChildren(payload, [])
    || payload.getAttribute("source") !== source) return;
  const values = (payload.getAttribute("values") ?? "").split(" ");
  if (values.length <= maximumWorkbookFilterColors) return values.map(value => value === "none" ? null : value);
}

/** @param records - WPS color criteria and their local styles. @param source - Declared style layer.
 * @param resolve - Workbook palette. @returns All choices when every referenced style can be decoded. */
function readWpsColors(records: readonly Element[], source: WorkbookFilterColorSource,
  resolve: ReturnType<typeof styleColorReader>): readonly (string | null)[] | undefined {
  const dxfs = records.at(-1);
  if (records.length < 3 || records.length > maximumWorkbookFilterColors + 1 || dxfs?.localName !== "dxfs" || dxfs.namespaceURI !== spreadNs
    || !hasKnownAttributes(dxfs, ["count"])) return;
  const styles = children(dxfs);
  if (styles.length > maximumWorkbookFilterColors || readIndex(dxfs, "count") !== styles.length
    || styles.some(style => style.namespaceURI !== spreadNs || style.localName !== "dxf")) return;
  const local = styles.map(style => readXlsxDifferential(style, resolve));
  const colors: (string | null)[] = [];
  for (const node of records.slice(0, -1)) {
    const entry = readColor(node, local, true);
    if (!entry || entry.source !== source) return;
    colors.push(entry.color);
  }
  return colors;
}

/** @param node - Standard primary color criterion. @param extension - Optional recognized multi-color payload.
 * @param styles - Global differentials. @param resolve - Workbook palette for WPS local differentials.
 * @param wpsFontFill - Whether this AutoFilter uses the recognized WPS producer marker.
 * @returns Valid criteria without partially applying an unsupported extension. */
export function readXlsxColorFilter(node: Element, extension: Element | undefined,
  styles: readonly (XlsxDifferentialStyle | undefined)[], resolve: ReturnType<typeof styleColorReader>, wpsFontFill: boolean): WorkbookColorFilterRule | undefined {
  const fallback = readColor(node, styles, wpsFontFill);
  if (!fallback) return;
  if (!extension) return { kind: "color", ...fallback };
  if (extension.namespaceURI !== spreadNs || extension.localName !== "extLst" || !hasKnownAttributes(extension, [])) return;
  const records = children(extension);
  const { source } = fallback;
  const first = records[0];
  const colors = first?.localName === "ext" && first.namespaceURI === spreadNs && records.length === 1
    ? readPortableColors(first, source) : readWpsColors(records, source, resolve);
  if (!colors || new Set(colors).size < 2
    || colors.some(color => !(source === "fill" && color === null) && !isWorkbookFilterColor(color))
    || !colors.some(color => color?.toUpperCase() === fallback.color?.toUpperCase())) return;
  return { kind: "color", source, colors };
}

/** @param document - Part that owns the filter column. @param column - Native filterColumn.
 * @param rule - Canonical colors. @param addStyle - Registers a differential style in the global styles part. */
export function writeXlsxColorFilter(document: Document, column: Element, rule: WorkbookColorFilterRule,
  addStyle: (style: XlsxDifferentialStyle) => number): void {
  const colors = workbookFilterColors(rule);
  const primary = colors.at(-1) ?? null;
  const fill = rule.source === "fill";
  const filter = document.createElementNS(spreadNs, "colorFilter");
  const style = xlsxColorDifferential(rule.source, primary);
  const index = addStyle(style);
  filter.setAttribute("dxfId", String(index));
  if (!fill) filter.setAttribute("cellColor", "0");
  column.appendChild(filter);
  if (colors.length === 1) return;

  // The standard fallback and saved row visibility are readable without a multi-color extension.
  const extensions = document.createElementNS(spreadNs, "extLst");
  const extension = document.createElementNS(spreadNs, "ext");
  extension.setAttribute("uri", colorsNamespace);
  const payload = document.createElementNS(colorsNamespace, "qkf:colors");
  payload.setAttribute("source", rule.source);
  payload.setAttribute("values", colors.map(color => color ?? "none").join(" "));
  extension.appendChild(payload);
  extensions.appendChild(extension);
  column.appendChild(extensions);
}
