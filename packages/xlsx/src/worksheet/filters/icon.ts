import type { Document, Element } from "@xmldom/xmldom";
import { workbookIconKey, type WorkbookIconFilterRule } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { children, spreadNs } from "../../opc/xml";
import { makeXlsxIconReference, readXlsxIconChoice, readXlsxIconReference } from "../conditional/icon-reference";
import { xlsxExtendedIconSets } from "../conditional/icon-set";

/** @param node - Filter choice in the base or enhanced format. @param extra - Optional WPS list of selected icons.
 * @returns A decoded icon predicate if both the primary and all extra selections are understood. */
export function readXlsxIconFilter(node: Element, extra?: Element): WorkbookIconFilterRule | undefined {
  const primary = readIconFilter(node);
  if (primary === undefined) return;
  if (!extra) return { kind: "icon", icons: [primary] };
  if (extra.namespaceURI !== spreadNs || extra.localName !== "extLst" || !hasKnownAttributes(extra, [])) return;
  const icons = children(extra).map(readIconFilter);
  if (icons.some(icon => icon === undefined)) return;
  const known = icons.filter(icon => icon !== undefined);
  const keys = new Set(known.map(workbookIconKey));
  if (keys.size !== known.length || !keys.has(workbookIconKey(primary))) return;
  return { kind: "icon", icons: known };
}

/** @param node - Column condition. @returns The glyph selected by a valid icon filter. */
function readIconFilter(node: Element) {
  const choice = readXlsxIconChoice(node, "iconFilter");
  if (!choice || !hasKnownAttributes(choice, ["iconSet", "iconId"]) || !hasKnownChildren(choice, [])) return;
  return readXlsxIconReference(choice);
}

/** @param document - Mutable package part. @param column - Native filter owner. @param rule - Canonical glyph choices. */
export function writeXlsxIconFilter(document: Document, column: Element, rule: WorkbookIconFilterRule): void {
  // Use a base glyph for the primary condition when possible. WPS reads every selected glyph from extLst.
  const primary = rule.icons.find(icon => !icon || !xlsxExtendedIconSets.has(icon.set));
  column.appendChild(makeXlsxIconReference(document, "iconFilter", primary === undefined ? rule.icons[0]! : primary).content);
  if (rule.icons.length === 1) return;
  const list = document.createElementNS(spreadNs, "extLst");
  for (const icon of rule.icons) list.appendChild(makeXlsxIconReference(document, "iconFilter", icon).content);
  column.appendChild(list);
}
