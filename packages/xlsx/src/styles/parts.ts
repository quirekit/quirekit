import type { Document, Element } from "@xmldom/xmldom";
import { supportsWorkbookIndent, workbookBorderSides, type WorkbookCellFormat } from "@quirekit/workbook";
import { child, children, spreadNs } from "../opc/xml";

/** @param rgb - Canonical opaque color. @returns SpreadsheetML ARGB. */
function argb(rgb: string): string { return "FF" + rgb.slice(1).toUpperCase(); }

/**
 * @param font - A clone of the active font.
 * @param name - Property element name.
 * @param value - Explicit value, or null to remove the property.
 */
function writeFontValue(font: Element, name: string, value: string | null): void {
  const existing = child(font, name);
  if (existing) font.removeChild(existing);
  if (value === null) return;
  const property = font.ownerDocument!.createElementNS(spreadNs, name);
  property.setAttribute("val", value);
  font.appendChild(property);
}

/** @param font - Independent font record. @param patch - Supported fields to modify. */
export function writeXlsxFont(font: Element, patch: WorkbookCellFormat): void {
  if (patch.fontFamily !== undefined) {
    writeFontValue(font, "name", patch.fontFamily);
    writeFontValue(font, "scheme", null);
  }
  if (patch.fontSize !== undefined) writeFontValue(font, "sz", String(patch.fontSize));
  for (const [name, flag] of [["b", patch.bold], ["i", patch.italic], ["u", patch.underline], ["strike", patch.strike]] as const) {
    if (flag !== undefined) writeFontValue(font, name, flag ? name === "u" ? "single" : "1" : null);
  }
  if (patch.color !== undefined) {
    const previous = child(font, "color");
    if (previous) font.removeChild(previous);
    const color = font.ownerDocument!.createElementNS(spreadNs, "color");
    if (patch.color === null) color.setAttribute("auto", "1");
    else color.setAttribute("rgb", argb(patch.color));
    font.appendChild(color);
  }
}

/**
 * @param document - Styles part.
 * @param rgb - Fill color or explicit absence.
 * @returns New fill record.
 */
export function xlsxFill(document: Document, rgb: string | null): Element {
  const fill = document.createElementNS(spreadNs, "fill");
  const pattern = document.createElementNS(spreadNs, "patternFill");
  pattern.setAttribute("patternType", rgb === null ? "none" : "solid");
  if (rgb !== null) {
    const foreground = document.createElementNS(spreadNs, "fgColor");
    foreground.setAttribute("rgb", argb(rgb));
    pattern.appendChild(foreground);
  }
  fill.appendChild(pattern);
  return fill;
}

/**
 * @param border - Clone of the active border record.
 * @param edges - Only the edges to replace, or null to clear the four cell edges.
 */
export function writeXlsxBorder(border: Element, edges: NonNullable<WorkbookCellFormat["borders"]> | null): void {
  const document = border.ownerDocument!;
  const orderedSides = ["start", "end", "left", "right", "top", "bottom", "diagonal", "vertical", "horizontal"];
  for (const side of workbookBorderSides) {
    const stroke = edges === null ? null : edges[side];
    if (stroke === undefined) continue;
    const edge = document.createElementNS(spreadNs, side);
    if (stroke) {
      edge.setAttribute("style", stroke.stroke);
      const color = document.createElementNS(spreadNs, "color");
      color.setAttribute("rgb", argb(stroke.color));
      edge.appendChild(color);
    }
    const previous = child(border, side);
    if (previous) border.replaceChild(edge, previous);
    else {
      const next = children(border).find(item => orderedSides.indexOf(item.localName ?? "") > orderedSides.indexOf(side));
      border.insertBefore(edge, next ?? null);
    }
  }
}

/**
 * @param xf - Independent cell format record.
 * @param inherited - The named style's alignment.
 * @param patch - Alignment and text fitting changes.
 */
export function writeXlsxAlignment(xf: Element, inherited: Element | undefined, patch: WorkbookCellFormat): void {
  const document = xf.ownerDocument!;
  const previous = child(xf, "alignment");
  const own = ["0", "false"].includes(xf.getAttribute("applyAlignment") ?? "") ? undefined : previous;
  const alignment = (own ?? inherited)?.cloneNode(true) as Element | undefined ?? document.createElementNS(spreadNs, "alignment");
  if (patch.horizontal !== undefined) alignment.setAttribute("horizontal", patch.horizontal ?? "general");
  if (patch.vertical !== undefined) alignment.setAttribute("vertical", patch.vertical);
  if (patch.indent !== undefined) {
    const horizontal = alignment.getAttribute("horizontal") as WorkbookCellFormat["horizontal"];
    if (patch.indent > 0 && !supportsWorkbookIndent(horizontal) && patch.horizontal == null) alignment.setAttribute("horizontal", "left");
    alignment.setAttribute("indent", String(patch.indent));
  }
  if (patch.horizontal !== undefined && alignment.hasAttribute("indent")
    && !supportsWorkbookIndent(alignment.getAttribute("horizontal") as WorkbookCellFormat["horizontal"])) {
    alignment.setAttribute("indent", "0");
  }
  if (patch.wrap !== undefined) alignment.setAttribute("wrapText", patch.wrap ? "1" : "0");
  if (patch.shrinkToFit !== undefined) alignment.setAttribute("shrinkToFit", patch.shrinkToFit ? "1" : "0");
  if (previous) xf.replaceChild(alignment, previous);
  else xf.insertBefore(alignment, child(xf, "protection") ?? child(xf, "extLst") ?? null);
  xf.setAttribute("applyAlignment", "1");
}
