import type { Document, Element } from "@xmldom/xmldom";
import { isWorkbookIconIdentity, workbookConditionalIconSetSizes, type WorkbookConditionalIconIdentity } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { children, readIndex, spreadNs } from "../../opc/xml";
import { xlsxConditionalNamespace } from "./extensions";
import { xlsxExtendedIconSets } from "./icon-set";

const markupCompatibility = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const namespaceDeclarations = "http://www.w3.org/2000/xmlns/";

/** @param node - Standard condition or markup compatibility wrapper. @param name - Entry expected by its owner.
 * @returns A supported native choice, when the wrapper declares only a known x14 condition and optional fallback. */
export function readXlsxIconChoice(node: Element, name: "iconFilter" | "sortCondition"): Element | undefined {
  if (node.localName === name && node.namespaceURI === spreadNs) return node;
  if (node.localName !== "AlternateContent" || node.namespaceURI !== markupCompatibility || !hasKnownAttributes(node, [])
    || !hasKnownChildren(node, ["Choice", "Fallback"])) return;
  const [choice, fallback] = children(node);
  if (choice?.localName !== "Choice" || !hasKnownAttributes(choice, ["Requires"])
    || !hasKnownChildren(choice, [name], xlsxConditionalNamespace)) return;
  const prefix = choice.getAttribute("Requires")?.trim();
  if (!prefix || /\s/u.test(prefix) || choice.lookupNamespaceURI(prefix) !== xlsxConditionalNamespace) return;
  const fallbackName = name === "iconFilter" ? "customFilters" : "sortCondition";
  if (fallback && (fallback.localName !== "Fallback" || !hasKnownAttributes(fallback, [])
    || !hasKnownChildren(fallback, [fallbackName], spreadNs))) return;
  return children(choice)[0];
}

/** @param node - Validated condition element. @param extended - Whether the owner uses the Office 2010 icon set.
 * @returns Its glyph or null for no icon, or undefined when invalid. */
export function readXlsxIconReference(node: Element, extended = node.namespaceURI === xlsxConditionalNamespace): WorkbookConditionalIconIdentity | null | undefined {
  if (!extended && node.namespaceURI !== spreadNs) return;
  const set = node.hasAttribute("iconSet") ? node.getAttribute("iconSet") : "3Arrows";
  if (!set || !Object.hasOwn(workbookConditionalIconSetSizes, set)) return;
  if (!extended && xlsxExtendedIconSets.has(set as WorkbookConditionalIconIdentity["set"])) return;
  if (!node.hasAttribute("iconId")) return extended ? undefined : null;
  const icon = { set, index: readIndex(node, "iconId") };
  return isWorkbookIconIdentity(icon) ? icon : undefined;
}

/** @param document - Part that will contain the reference. @param tag - Native condition element.
 * @param icon - Selected glyph, or null for no glyph. @returns The leaf and any standard compatibility wrapper. */
export function makeXlsxIconReference(document: Document, tag: "iconFilter" | "sortCondition",
  icon: WorkbookConditionalIconIdentity | null) {
  const extended = Boolean(icon && xlsxExtendedIconSets.has(icon.set));
  const leaf = document.createElementNS(extended ? xlsxConditionalNamespace : spreadNs, extended ? `x14:${tag}` : tag);
  if (icon || tag === "iconFilter") leaf.setAttribute("iconSet", icon?.set ?? "3Arrows");
  if (icon) leaf.setAttribute("iconId", String(icon.index));
  if (!extended) return { leaf, content: leaf };
  const content = document.createElementNS(markupCompatibility, "mc:AlternateContent");
  const choice = document.createElementNS(markupCompatibility, "mc:Choice");
  choice.setAttributeNS(namespaceDeclarations, "xmlns:x14", xlsxConditionalNamespace);
  choice.setAttribute("Requires", "x14");
  choice.appendChild(leaf);
  content.appendChild(choice);
  if (tag === "iconFilter") {
    // Older readers keep the saved hidden flags and can clear this permissive fallback.
    const fallback = document.createElementNS(markupCompatibility, "mc:Fallback");
    const filters = document.createElementNS(spreadNs, "customFilters");
    for (const operator of ["equal", "notEqual"]) {
      const condition = document.createElementNS(spreadNs, "customFilter");
      if (operator !== "equal") condition.setAttribute("operator", operator);
      condition.setAttribute("val", "");
      filters.appendChild(condition);
    }
    fallback.appendChild(filters);
    content.appendChild(fallback);
  }
  return { leaf, content };
}
