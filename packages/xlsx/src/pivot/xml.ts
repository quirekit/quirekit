import type { Document, Element } from "@xmldom/xmldom";
import { strToU8 } from "fflate";
import { children, parsePart, relationshipNs, spreadNs } from "../opc/xml";

/** Relationship roles for the three parts of a worksheet PivotTable. */
export const pivotRoles = {
  definition: relationshipNs + "/pivotTable",
  cache: relationshipNs + "/pivotCacheDefinition",
  records: relationshipNs + "/pivotCacheRecords"
} as const;

/** Native content-type members indexed by what the part stores. */
export const pivotContentTypes = {
  definition: "application/vnd.openxmlformats-officedocument.spreadsheetml.pivotTable+xml",
  cache: "application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheDefinition+xml",
  records: "application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheRecords+xml"
} as const;

/** @param tag - Internal native root element. @param path - Designated part. @returns Standard SpreadsheetML document. */
export function pivotXml(tag: string, path: string): Document {
  return parsePart(strToU8('<' + tag + ' xmlns="' + spreadNs + '" xmlns:r="' + relationshipNs + '"/>'), path);
}

/** @param node - Native pivot element. @param fields - Unqualified, validated XML attributes. */
export function pivotAttributes(node: Element, fields: Readonly<Record<string, string | number | boolean | undefined>>): void {
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) {
    node.setAttribute(key, typeof value === "boolean" ? value ? "1" : "0" : String(value));
  }
}

/** @param parent - Native container. @param name - Child element. @param fields - Native values.
 * @returns New child. */
export function pivotChild(parent: Element, name: string, fields: Readonly<Record<string, string | number | boolean | undefined>> = {}): Element {
  const child = parent.ownerDocument!.createElementNS(spreadNs, name);
  pivotAttributes(child, fields);
  parent.appendChild(child);
  return child;
}

/** @param parent - Optional native list. @param name - Only admitted entry name.
 * @returns Same-namespace members, with any stated count checked against the contents. */
export function pivotMembers(parent: Element | undefined, name: string): Element[] {
  if (!parent) return [];
  const entries = children(parent);
  if (entries.some(entry => entry.namespaceURI !== spreadNs || entry.localName !== name)
    || parent.hasAttribute("count") && parent.getAttribute("count") !== String(entries.length)) {
    throw new Error("数据透视表部件的列表与计数不一致。");
  }
  return entries;
}
