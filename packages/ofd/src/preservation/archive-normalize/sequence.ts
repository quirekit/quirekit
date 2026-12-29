import { applySourceEdits } from "../xml/edits";
import { ofdNamespace, parseSourceXml, sourceChild } from "../xml/parse";
import type { SourceEdit, SourceElement, SourceXml } from "../xml/types";
import { producerCalendarDay } from "./entry/dates";
import type { OFDArchiveStructureChange } from "./types";

const sequences = new Map([
  ["DocInfo", ["DocID", "Title", "Author", "Subject", "Abstract", "CreationDate", "ModDate", "DocUsage", "Cover", "Keywords",
    "Creator", "CreatorVersion", "CustomDatas"]],
  ["CommonData", ["MaxUnitID", "PageArea", "PublicRes", "DocumentRes", "TemplatePage", "DefaultCS"]],
  ["Document", ["CommonData", "Pages", "Outlines", "Permissions", "Actions", "VPreferences", "Bookmarks", "Annotations",
    "CustomTags", "Attachments", "Extensions"]],
  ["DocBody", ["DocInfo", "DocRoot", "Versions", "Signatures"]],
  ["Page", ["Template", "PageRes", "Area", "Content", "Actions"]]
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
  if (element.localName === "Page") {
    // Move declarations only within the header. Never move content or actions to rescue a
    // malformed page, or decide which of several conflicting areas the producer intended.
    const singles = new Set<string>();
    for (const [i, child] of children.entries()) {
      const name = child.localName;
      if (name === "Template" || name === "PageRes") continue;
      if (singles.has(name) || (name !== "Area" && sorted[i] !== child)) return [];
      singles.add(name);
    }
  }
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
    if (!["ModDate", "CreationDate"].includes(field.localName) || field.children.length) continue;
    const day = producerCalendarDay(value);
    if (!day) continue;
    dates.push({ start: field.contentAt, end: field.closeAt, value: day });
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
 * Apply geometry and action edits first. Their source offsets are invalid once a header
 * declaration moves. Stable ordering preserves equal-ZOrder templates and resource precedence.
 * @param entries - Independent candidate entries.
 * @param path - Structural member path.
 * @param xml - Original lexical nodes and source.
 * @param edits - Part-local edits in original coordinates.
 * @param changes - Source-located evidence.
 * @param canonical - Whether to unify the namespace in a strict projection.
 * @returns Whether this page needs its effective area rechecked after a header reorder.
 */
export function writeArchivePart(entries: Map<string, Uint8Array>, path: string, xml: SourceXml, edits: SourceEdit[],
  changes: OFDArchiveStructureChange[], canonical: boolean): boolean {
  const encoder = new TextEncoder();
  if (edits.length) entries.set(path, encoder.encode(applySourceEdits(xml.text, edits)));
  if (!canonical && xml.root.localName !== "Page") return false;
  let current = edits.length ? parseSourceXml(entries.get(path)!, path) : xml;
  const order = current.root.localName === "Page" ? inOrder(current.root, current.text) : [];
  if (order.length) {
    const data = encoder.encode(applySourceEdits(current.text, order));
    entries.set(path, data);
    changes.push({ clause: "GB/T 33190 附录 A.13", path, message: "按 Template、PageRes、Area 排列页面声明，保留同类引用的原始顺序。" });
    if (canonical) current = parseSourceXml(data, path);
  }
  if (canonical) {
    const standard = normalizeArchiveNamespace(current);
    if (standard !== undefined) {
      entries.set(path, encoder.encode(standard));
      changes.push({ clause: "GB/T 33190 第 7.1 条", path, message: "将已识别的版式元素统一为 ofd 前缀及 2016 版命名空间。" });
    }
  }
  return order.length > 0;
}

/**
 * Restore the required ofd prefix on a candidate using lexical tag offsets. A large
 * producer file can have two edits per element, so assemble its string only once.
 * @param xml - Structural part after content normalization.
 * @returns Corrected document or undefined if unchanged or a foreign binding conflicts.
 */
export function normalizeArchiveNamespace(xml: SourceXml): string | undefined {
  const { root, text } = xml;
  if (root.namespace !== ofdNamespace) return;
  const fragments: string[] = [];
  let at = 0;

  /** @param start - Original token start. @param end - Exclusive token end. @param value - Replacement. */
  function replace(start: number, end: number, value: string): void {
    fragments.push(text.slice(at, start), value);
    at = end;
  }

  /** @param node - Current source element. @returns Whether its prefix bindings can be preserved. */
  function visit(node: SourceElement): boolean {
    if (node.namespace !== ofdNamespace) return true;
    const name = "ofd:" + node.localName;
    if (node.name !== name) replace(node.outerStart + 1, node.outerStart + 1 + node.name.length, name);
    for (const [key, attribute] of node.attributes) {
      if (key !== "xmlns" && !key.startsWith("xmlns:")) continue;
      if (/^http:\/\/www\.ofdspec\.org\/?$/u.test(attribute.value)) replace(attribute.start, attribute.end, ofdNamespace);
      else if (key === "xmlns:ofd" && attribute.value !== ofdNamespace) return false;
    }
    if (node === root && !node.attributes.has("xmlns:ofd")) replace(node.insertAt, node.insertAt, ' xmlns:ofd="' + ofdNamespace + '"');
    for (const child of node.children) if (!visit(child)) return false;
    if (node.name !== name && !node.selfClosing) replace(node.closeAt + 2, node.closeAt + 2 + node.name.length, name);
    return true;
  }
  if (!visit(root) || !fragments.length) return;
  fragments.push(text.slice(at));
  return fragments.join("");
}
