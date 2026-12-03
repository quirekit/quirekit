import type { Document, Element } from "@xmldom/xmldom";
import { children, spreadNs } from "../opc/xml";

/**
 * @param value - SpreadsheetML escaped string.
 * @returns Workbook text with control characters restored.
 */
export function decodeXlsxText(value: string): string {
  return value.replace(/_x([0-9a-f]{4})_/gi, (_match, digits: string) => String.fromCharCode(Number.parseInt(digits, 16)));
}

/**
 * @param value - Authored cell text.
 * @returns Text for an XML string node, with Excel escape sequences kept distinct from literal text.
 */
export function encodeXlsxText(value: string): string {
  return value.replace(/_x[0-9a-f]{4}_/gi, match => "_x005F_" + match.slice(1)).replace(
    /[\u0000-\u0008\u000b-\u001f\ufffe\uffff\p{Surrogate}]/gu,
    character => `_x${character.charCodeAt(0).toString(16).padStart(4, "0").toUpperCase()}_`
  );
}

/**
 * @param document - Owning worksheet. @param parent - Element receiving text.
 * @param name - Standard SpreadsheetML element. @param value - Already escaped body text.
 */
export function insertXlsxText(document: Document, parent: Element, name: string, value: string): void {
  const element = document.createElementNS(spreadNs, name);
  element.appendChild(document.createTextNode(value));
  if (name === "t" && /^\s|\s$/u.test(value)) element.setAttribute("xml:space", "preserve");
  const extension = children(parent).find(item => item.localName === "extLst");
  parent.insertBefore(element, extension ?? null);
}
