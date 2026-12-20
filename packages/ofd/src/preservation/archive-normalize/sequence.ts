import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChild } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import type { OFDArchiveStructureChange } from "./types";

const sequences = new Map([
  ["DocInfo", ["DocID", "Title", "Author", "Subject", "Abstract", "CreationDate", "ModDate", "DocUsage", "Cover", "Keywords",
    "Creator", "CreatorVersion", "CustomDatas"]],
  ["CommonData", ["MaxUnitID", "PageArea", "PublicRes", "DocumentRes", "TemplatePage", "DefaultCS"]],
  ["Document", ["CommonData", "Pages", "Outlines", "Permissions", "Actions", "VPreferences", "Bookmarks", "Annotations",
    "CustomTags", "Attachments", "Extensions"]],
  ["DocBody", ["DocInfo", "DocRoot", "Versions", "Signatures"]]
]);

/**
 * Restore schema order only for known, element-only records. Repeated resources retain relative order.
 * @param element - One non-drawing container.
 * @param text - Its complete lexical part.
 * @returns Replacements preserving prefixes, comments, spacing and attribute values.
 */
function inOrder(element: SourceElement, text: string): SourceEdit[] {
  const order = sequences.get(element.localName), children = element.children;
  if (!order || element.text.trim() || children.some(node => node.namespace !== ofdNamespace || !order.includes(node.localName))) return [];
  const sorted = [...children].sort((left, right) => order.indexOf(left.localName) - order.indexOf(right.localName));
  const edits: SourceEdit[] = [];
  for (const [i, child] of children.entries()) {
    const next = sorted[i]!;
    if (next !== child) edits.push({ start: child.outerStart, end: child.outerEnd, value: text.slice(next.outerStart, next.outerEnd) });
  }
  return edits;
}

/**
 * Reopen after structural edits. Repair inner containers before moving them as intact lexical units.
 * @param entries - Candidate package.
 * @param path - Document or main entrance.
 * @param changes - Changes made on this candidate.
 */
export function orderArchiveRecord(entries: Map<string, Uint8Array>, path: string, changes: OFDArchiveStructureChange[]): void {
  const xml = parseSourceXml(entries.get(path)!, path);
  const container = path === "OFD.xml" ? sourceChild(xml.root, "DocBody") : xml.root;
  if (!container) return;
  const child = sourceChild(container, path === "OFD.xml" ? "DocInfo" : "CommonData");
  const dates: SourceEdit[] = [];
  if (child?.localName === "DocInfo") for (const field of child.children) {
    const value = field.text.trim();
    if (!["ModDate", "CreationDate"].includes(field.localName) || field.children.length ||
      !/^\d{4}-\d{2}-\d{2}[T ]\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)?$/u.test(value)
      || !Number.isFinite(Date.parse(value.replace(" ", "T")))) continue;
    dates.push({ start: field.contentAt, end: field.closeAt, value: value.slice(0, 10) });
    changes.push({ clause: "GB/T 33190 表 4", path, message: field.localName + " 取原时间 " + value + " 所在的日历日期。" });
  }
  let text = applySourceEdits(xml.text, dates);
  const inner = dates.length ? sourceChild(sourceChild(parseSourceXml(new TextEncoder().encode(text), path).root, "DocBody")!, "DocInfo") : child;
  const edits = inner ? inOrder(inner, text) : [];
  text = applySourceEdits(text, edits);
  const root = edits.length || dates.length ? parseSourceXml(new TextEncoder().encode(text), path).root : xml.root;
  text = applySourceEdits(text, inOrder(path === "OFD.xml" ? sourceChild(root, "DocBody")! : root, text));
  if (text === xml.text) return;
  entries.set(path, new TextEncoder().encode(text));
  changes.push({ clause: "GB/T 33190 附录 A", path, message: "按标准结构排列入口字段，同类声明顺序保持不变。" });
}

/**
 * Normalize only actual namespace declarations, never text, comments or external payloads.
 * @param node - Structural root indexed by the source reader.
 * @param edits - Original XML replacement intervals.
 */
export function normalizeArchiveNamespace(node: SourceElement, edits: SourceEdit[]): void {
  for (const [key, attribute] of node.attributes) {
    if ((key === "xmlns" || key.startsWith("xmlns:")) && /^http:\/\/www\.ofdspec\.org\/?$/u.test(attribute.value)) {
      edits.push({ start: attribute.start, end: attribute.end, value: ofdNamespace });
    }
  }
  for (const child of node.children) normalizeArchiveNamespace(child, edits);
}
