import type { Element } from "@xmldom/xmldom";
import { workbookBorderSides, type WorkbookBorderSide, type WorkbookCellBorder, type WorkbookCellFormat,
  type WorkbookTableStyleElement } from "@quirekit/workbook";
import { child, readIndex, readSize } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";
import { readWorkbookBorderStroke } from "../../styles/read";
import { builtinNumberFormats } from "../../styles/numbers";

/** @param node - Differential font switch. @returns Explicit toggle if the value is understood. */
function enabled(node: Element | undefined): boolean | undefined {
  if (!node) return;
  const value = node.getAttribute("val");
  if (!value || ["1", "true", "single"].includes(value)) return true;
  if (["0", "false", "none"].includes(value)) return false;
}

/** @param node - Differential row or column edge. @param color - Source workbook palette.
 * @returns A stroke, explicit clear, or no override. */
function readEdge(node: Element | undefined, color: ReturnType<typeof styleColorReader>): WorkbookCellBorder | null | undefined {
  if (!node) return;
  const style = node.getAttribute("style");
  if (!style || style === "none") return null;
  const stroke = readWorkbookBorderStroke(node);
  const ink = child(node, "color");
  const resolved = ink ? color(ink) : "#000000";
  if (stroke && resolved) return { stroke, color: resolved };
}

/** @param node - Source differential formatting record. @param color - Source palette.
 * @returns Display attributes for an ordinary-table style element. */
export function readXlsxTableDifferential(node: Element, color: ReturnType<typeof styleColorReader>): WorkbookTableStyleElement {
  const font = child(node, "font"), fill = child(node, "fill"), border = child(node, "border"), numFmt = child(node, "numFmt");
  const pattern = fill && child(fill, "patternFill"), patternType = pattern?.getAttribute("patternType");
  const fillColor = pattern && (patternType === "solid" ? child(pattern, "fgColor") ?? child(pattern, "bgColor")
    : !patternType ? child(pattern, "bgColor") : undefined);
  const borders: Partial<Record<WorkbookBorderSide, WorkbookCellBorder | null>> = {};
  if (border) for (const side of workbookBorderSides) {
    const edge = readEdge(child(border, side), color);
    if (edge !== undefined) borders[side] = edge;
  }
  const properties = {
    fontFamily: font && child(font, "name")?.getAttribute("val") || undefined,
    fontSize: font && readSize(child(font, "sz"), "val"),
    bold: enabled(font && child(font, "b")), italic: enabled(font && child(font, "i")),
    underline: enabled(font && child(font, "u")), strike: enabled(font && child(font, "strike")),
    color: color(font && child(font, "color")), background: color(fillColor),
    numberFormat: numFmt && (numFmt.getAttribute("formatCode") || builtinNumberFormats.get(readIndex(numFmt, "numFmtId") ?? -1))
  } satisfies WorkbookCellFormat;
  const format: WorkbookCellFormat = {
    ...Object.fromEntries(Object.entries(properties).filter(([, value]) => value !== undefined)),
    ...(Object.keys(borders).length && { borders })
  };
  return { format, horizontal: readEdge(border && child(border, "horizontal"), color),
    vertical: readEdge(border && child(border, "vertical"), color) };
}
