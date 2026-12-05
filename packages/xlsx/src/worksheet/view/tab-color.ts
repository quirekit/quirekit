import type { Element } from "@xmldom/xmldom";
import { workbookWorksheetTabColor } from "@quirekit/workbook";
import { children, spreadNs } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";

/** @param sheet - Native worksheet root. @returns Its SpreadsheetML properties, if present. */
function sheetProperties(sheet: Element): Element | undefined {
  return children(sheet, "sheetPr").find(node => node.namespaceURI === spreadNs);
}

/** @param properties - Native worksheet properties. @returns Their tab color element, when present. */
function tabColor(properties: Element | undefined): Element | undefined {
  return properties && children(properties, "tabColor").find(node => node.namespaceURI === spreadNs);
}

/** @param sheet - Original worksheet root. @param resolve - Color reader for this workbook's theme and palette.
 * @returns The opaque display color, or the default tab appearance. */
export function readXlsxTabColor(sheet: Element, resolve: ReturnType<typeof styleColorReader>): string | undefined {
  return resolve(tabColor(sheetProperties(sheet)));
}

/** @param sheet - Mutable worksheet root. @param authored - Confirmed opaque color, or omission to clear it. */
export function writeXlsxTabColor(sheet: Element, authored: string | undefined): void {
  const previous = sheetProperties(sheet);
  const existing = tabColor(previous);
  const color = workbookWorksheetTabColor(authored);
  if (color === undefined) {
    if (existing) previous!.removeChild(existing);
    return;
  }
  const document = sheet.ownerDocument!;
  const properties = previous ?? document.createElementNS(spreadNs, "sheetPr");
  if (!previous) sheet.insertBefore(properties, sheet.firstChild);
  const node = document.createElementNS(spreadNs, "tabColor");
  node.setAttribute("rgb", "FF" + color.slice(1));
  if (existing) properties.replaceChild(node, existing);
  else properties.insertBefore(node, properties.firstChild);
}
