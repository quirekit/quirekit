import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes } from "../../opc/shape";
import { child, children, spreadNs } from "../../opc/xml";

/** Office 2010 enhanced conditional formats. */
export const xlsxConditionalNamespace = "http://schemas.microsoft.com/office/spreadsheetml/2009/9/main";
/** Spreadsheet formula and range operands inside Office extensions. */
export const xlsxConditionalOperands = "http://schemas.microsoft.com/office/excel/2006/main";
/** Legacy rule link to an enhanced data bar. */
export const xlsxConditionalReferenceUri = "{B025F937-C7B1-47D3-B67F-A62EFF666E3E}";
/** Worksheet extension that stores enhanced conditional formatting. */
export const xlsxConditionalExtensionUri = "{78C0D931-6437-407D-A8EE-F0AAD7539E65}";

/** @param extension - Worksheet extension. @returns Whether it owns enhanced conditional formats. */
export function isXlsxConditionalExtension(extension: Element): boolean {
  return extension.localName === "ext" && extension.namespaceURI === spreadNs
    && extension.getAttribute("uri")?.toUpperCase() === xlsxConditionalExtensionUri;
}

/** @param worksheet - Source worksheet. @returns Extended condition groups by native ID, or undefined if they cannot be matched. */
export function xlsxConditionExtensions(worksheet: Element): ReadonlyMap<string, Element> | undefined {
  const root = child(worksheet, "extLst");
  const matches = root ? children(root, "ext").filter(isXlsxConditionalExtension) : [];
  const index = new Map<string, Element>();
  if (!matches.length) return index;
  const extension = matches[0]!;
  const list = child(extension, "conditionalFormattings");
  if (matches.length !== 1 || list?.namespaceURI !== xlsxConditionalNamespace || children(extension).length !== 1
    || !hasKnownAttributes(extension, ["uri"]) || !hasKnownAttributes(list, [])) return;
  for (const container of children(list)) {
    if (container.localName !== "conditionalFormatting" || container.namespaceURI !== xlsxConditionalNamespace
      || !hasKnownAttributes(container, [])) return;
    const members = children(container), range = members.at(-1);
    if (range?.localName !== "sqref" || range.namespaceURI !== xlsxConditionalOperands || !hasKnownAttributes(range, [])
      || children(range).length || members.length < 2) return;
    for (const rule of members.slice(0, -1)) {
      const priority = rule.getAttribute("priority");
      const id = rule.getAttribute("id")?.toUpperCase() || (priority ? "PRIORITY:" + priority : undefined);
      if (rule.localName !== "cfRule" || rule.namespaceURI !== xlsxConditionalNamespace || !id || index.has(id)) return;
      index.set(id, rule);
    }
  }
  return index;
}

/** @param rule - Standard fallback rule. @returns ID linking the fallback to its x14 record. */
export function xlsxDataBarExtensionId(rule: Element): string | undefined {
  const list = child(rule, "extLst"), ext = list && child(list, "ext"), ref = ext && child(ext, "id");
  if (!list || !ext || children(list).length !== 1 || children(ext).length !== 1 || ref?.namespaceURI !== xlsxConditionalNamespace
    || ext.namespaceURI !== spreadNs || ext.getAttribute("uri")?.toUpperCase() !== xlsxConditionalReferenceUri
    || !hasKnownAttributes(list, []) || !hasKnownAttributes(ext, ["uri"]) || !hasKnownAttributes(ref, []) || children(ref).length) return;
  return ref.textContent?.trim().toUpperCase() || undefined;
}

/** @param rule - Standard fallback rule. @param sqref - Its target range. @param source - Indexed extended targets.
 * @returns The paired x14 bar, when its identity and ranges agree. */
export function xlsxDataBarExtension(rule: Element, sqref: string, source: ReadonlyMap<string, Element>): Element | undefined {
  const id = xlsxDataBarExtensionId(rule);
  const extended = id ? source.get(id) : undefined;
  if (!extended || extended.getAttribute("type") !== "dataBar" || !hasKnownAttributes(extended, ["type", "id"]) || children(extended).length !== 1) return;
  const range = child(extended.parentNode as Element, "sqref");
  const bar = child(extended, "dataBar");
  if (bar?.namespaceURI !== xlsxConditionalNamespace || normalizeSqref(range?.textContent ?? "") !== normalizeSqref(sqref)) return;
  return bar;
}

/** @param owner - XML parent. @param namespace - Child namespace. @param name - Qualified name.
 * @param text - Optional native character content. @returns Attached XML element. */
export function appendXlsxConditionalElement(owner: Element, namespace: string, name: string, text?: string): Element {
  const element = owner.ownerDocument!.createElementNS(namespace, name);
  if (text !== undefined) element.appendChild(owner.ownerDocument!.createTextNode(text));
  owner.appendChild(element);
  return element;
}

/** @param worksheet - Writable sheet with base conditional rules installed.
 * @param groups - Standalone enhanced rules and companions of base rules. */
export function writeXlsxConditionalExtensions(worksheet: Element, groups: readonly Element[]): void {
  const existing = child(worksheet, "extLst");
  if (existing) for (const previous of children(existing).filter(isXlsxConditionalExtension)) existing.removeChild(previous);
  if (!groups.length) {
    if (existing && !children(existing).length) worksheet.removeChild(existing);
    return;
  }
  const append = appendXlsxConditionalElement;
  const wrapper = append(existing ?? append(worksheet, spreadNs, "extLst"), spreadNs, "ext");
  wrapper.setAttribute("uri", xlsxConditionalExtensionUri);
  const list = append(wrapper, xlsxConditionalNamespace, "x14:conditionalFormattings");
  for (const group of groups) list.appendChild(group);
}

/** @param ranges - Native references in one sheet. @returns Threshold coverage with standard spacing and case. */
function normalizeSqref(ranges: string): string {
  return ranges.trim().replace(/\$/gu, "").replace(/\s+/gu, " ").toUpperCase();
}
