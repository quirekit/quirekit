import { DOMParser, XMLSerializer, normalizeLineEndings, onErrorStopParsing, type Document, type Element } from "@xmldom/xmldom";
import { strFromU8, strToU8 } from "fflate";

/** SpreadsheetML worksheet and workbook namespace. */
export const spreadNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

/** Namespace of spreadsheet relationship attributes. */
export const relationshipNs = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

/** Namespace used at the root of an OPC .rels part. */
export const packageRelationshipNs = "http://schemas.openxmlformats.org/package/2006/relationships";

/** Namespace used at the root of the OPC content type manifest. */
export const contentTypeNs = "http://schemas.openxmlformats.org/package/2006/content-types";

/** @param bytes - Original XML part. @param name - Part name for diagnostics. @returns XML accepted by the package policy. */
export function readXlsxXmlPartText(bytes: Uint8Array | undefined, name: string): string {
  if (!bytes) throw new Error(`XLSX 缺少部件 ${name}。`);
  const xml = strFromU8(bytes);
  if (/<!DOCTYPE\b/i.test(xml)) throw new Error(`XLSX 部件 ${name} 包含不支持的文档类型声明。`);
  return xml;
}

/** @param xml - XML text after checking the part policy. @param name - Part name for diagnostics. @returns Portable XML document. */
function parsePortableXml(xml: string, name: string): Document {
  try {
    return new DOMParser({ onError: onErrorStopParsing }).parseFromString(xml, "application/xml");
  } catch (cause) {
    throw new Error(`无法解析 XLSX 部件 ${name}。`, { cause });
  }
}

/** @param bytes - Part to parse. @param name - Part name for diagnostics. @returns Parsed XML. */
export function parsePart(bytes: Uint8Array | undefined, name: string): Document {
  return parsePortableXml(readXlsxXmlPartText(bytes, name), name);
}

/**
 * Reads a worksheet using the browser's compact native DOM when available.
 * @param bytes - Original worksheet XML bytes. @param name - Worksheet part name.
 * @returns Worksheet root for import readers. The writer separately opens the original part.
 */
export function parseWorksheetPart(bytes: Uint8Array | undefined, name: string): Element {
  return parseXlsxWorksheetXml(readXlsxXmlPartText(bytes, name), name);
}

/** @param xml - Checked worksheet XML or a bounded slice preserving its namespace context.
 * @param name - Part name for diagnostics. @returns A worksheet root from the available parser. */
export function parseXlsxWorksheetXml(xml: string, name: string): Element {
  if (typeof globalThis.DOMParser === "function") {
    try {
      const document = new globalThis.DOMParser().parseFromString(normalizeLineEndings(xml), "application/xml");
      const root = document.documentElement;
      if (root?.localName === "worksheet" && root.namespaceURI === spreadNs
        && document.getElementsByTagNameNS("*", "parsererror").length === 0) {
        // Both DOM implementations expose the standard element properties used by the import readers.
        return root as unknown as Element;
      }
    } catch {
      // A browser host can restrict string-based DOM parsing. The portable parser still checks the same source.
    }
  }
  return rootOf(parsePortableXml(xml, name), spreadNs, "worksheet");
}

/**
 * @param document - XML part to serialize.
 * @returns UTF-8 part bytes.
 */
export function writePart(document: Document): Uint8Array {
  return strToU8(new XMLSerializer().serializeToString(document));
}

/**
 * @param node - Parent element.
 * @param name - Optional child local name.
 * @returns Direct children in source order.
 */
export function children(node: Element, name?: string): Element[] {
  const items: Element[] = [];
  for (let child = node.firstChild; child !== null; child = child.nextSibling) {
    if (child.nodeType === 1 && (name === undefined || (child as Element).localName === name)) items.push(child as Element);
  }
  return items;
}

/**
 * @param node - Parent element.
 * @param name - Direct child local name.
 * @returns First matching element.
 */
export function child(node: Element, name: string): Element | undefined {
  for (let child = node.firstChild; child !== null; child = child.nextSibling) {
    if (child.nodeType === 1 && (child as Element).localName === name) return child as Element;
  }
  return undefined;
}

/**
 * @param node - XML node to check.
 * @param namespace - Expected namespace.
 * @param name - Expected root local name.
 * @returns Valid document element.
 */
export function rootOf(node: Document, namespace: string, name: string): Element {
  const root = node.documentElement;
  if (root?.localName !== name || root.namespaceURI !== namespace) throw new Error(`不支持的 XLSX ${name} 部件。`);
  return root;
}

/** @param node - Optional XML element. @param key - Integer attribute. @returns A valid present nonnegative index. */
export function readIndex(node: Element | undefined, key: string): number | undefined {
  return parseIndex(node?.getAttribute(key));
}

/** @param value - Raw decimal index from DOM or streaming XML. @returns A safe, present, nonnegative index. */
export function parseIndex(value: string | null | undefined): number | undefined {
  if (!value || !/^\d+$/u.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

/** @param node - Optional XML element. @param key - Size attribute. @returns A finite positive dimension. */
export function readSize(node: Element | undefined, key: string): number | undefined {
  const value = Number(node?.getAttribute(key));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** @param value - OOXML boolean attribute. @returns Whether the attribute is explicitly true. */
export function isTrue(value: string | null | undefined): boolean {
  return value === "1" || value === "true";
}
