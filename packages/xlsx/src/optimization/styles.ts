import { XMLSerializer, type Element } from "@xmldom/xmldom";
import { hasKnownAttributes } from "../opc/shape";
import { child, children, readIndex, relationshipNs, spreadNs } from "../opc/xml";
import type { XlsxOptimizationPart } from "./types";

const xmlns = "http://www.w3.org/2000/xmlns/";
const xml = "http://www.w3.org/XML/1998/namespace";
const compatibility = "http://schemas.openxmlformats.org/markup-compatibility/2006";

/** @param root - Workbook, stylesheet, or ordinary worksheet. @returns Whether its style references are standard SpreadsheetML. */
function hasKnownStyleConsumers(root: Element): boolean {
  const pending = [root];
  while (pending.length) {
    const element = pending.pop()!;
    if (element.namespaceURI !== spreadNs || element.localName === "extLst") return false;
    for (const attribute of Array.from(element.attributes)) {
      const ns = attribute.namespaceURI;
      if (ns && ns !== xmlns && ns !== xml && ns !== relationshipNs
        && !(ns === compatibility && attribute.localName === "Ignorable")) return false;
    }
    for (const member of children(element)) pending.push(member);
  }
  return true;
}

/** @param sheet - Native worksheet. @returns Its cell, row, and column style index owners. */
function* styleReferences(sheet: Element): Iterable<[element: Element, attribute: string]> {
  for (const cols of children(sheet, "cols")) for (const col of children(cols, "col")) {
    if (col.hasAttribute("style")) yield [col, "style"];
  }
  const data = child(sheet, "sheetData");
  for (const row of data ? children(data, "row") : []) {
    if (row.hasAttribute("s")) yield [row, "s"];
    for (const cell of children(row, "c")) if (cell.hasAttribute("s")) yield [cell, "s"];
  }
}

/** @param workbook - Workbook metadata whose extensions may refer to styles. @param style - Package style definitions.
 * @param sheets - All ordinary worksheets in the workbook. @param changed - XML entries that now require serialization.
 * @returns Exact duplicate records compacted after validating every reference. */
export function compactXlsxCellStyles(workbook: Element, style: XlsxOptimizationPart, sheets: readonly XlsxOptimizationPart[], changed: Set<XlsxOptimizationPart>): number {
  const table = child(style.root, "cellXfs");
  if (!table || table.namespaceURI !== spreadNs || !hasKnownAttributes(table, ["count"])) return 0;
  const formats = children(table);
  if (!formats.length || formats.some(format => format.localName !== "xf" || format.namespaceURI !== spreadNs)) return 0;
  const records = new Map<string, number>();
  const duplicates: Element[] = [];
  const serializer = new XMLSerializer();
  const indexMap = formats.map(format => {
    const key = serializer.serializeToString(format);
    const registered = records.get(key);
    if (registered !== undefined) { duplicates.push(format); return registered; }
    const index = records.size;
    records.set(key, index);
    return index;
  });
  if (!duplicates.length || !hasKnownStyleConsumers(workbook) || !hasKnownStyleConsumers(style.root)
    || sheets.some(sheet => !hasKnownStyleConsumers(sheet.root))) return 0;

  // Collect updates without changing the XML so a malformed or opaque reference leaves the index table untouched.
  const updates: { sheet: XlsxOptimizationPart; element: Element; attribute: string; value: number }[] = [];
  for (const sheet of sheets) for (const [element, attribute] of styleReferences(sheet.root)) {
    const index = readIndex(element, attribute);
    const value = index === undefined ? undefined : indexMap[index];
    if (value === undefined) return 0;
    if (value !== index) updates.push({ sheet, element, attribute, value });
  }
  for (const { sheet, element, attribute, value } of updates) {
    element.setAttribute(attribute, String(value));
    changed.add(sheet);
  }
  for (const duplicate of duplicates) table.removeChild(duplicate);
  table.setAttribute("count", String(records.size));
  changed.add(style);
  return duplicates.length;
}
