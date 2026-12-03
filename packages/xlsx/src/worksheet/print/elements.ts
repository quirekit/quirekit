import type { Element } from "@xmldom/xmldom";
import { child, children, spreadNs } from "../../opc/xml";

/** Worksheet elements following column breaks in SpreadsheetML order. */
export const afterXlsxPrintElements = ["customProperties", "cellWatches", "ignoredErrors", "smartTags", "drawing",
  "legacyDrawing", "legacyDrawingHF", "picture", "oleObjects", "controls", "webPublishItems", "tableParts", "extLst"];

/** @param owner - Native worksheet or properties. @param name - Child element. @param subsequent - Following children in schema order.
 * @returns Existing or correctly placed SpreadsheetML element. */
export function ensureXlsxPrintElement(owner: Element, name: string, subsequent: readonly string[] = []): Element {
  const current = child(owner, name);
  if (current) return current;
  const node = owner.ownerDocument!.createElementNS(spreadNs, name);
  owner.insertBefore(node, children(owner).find(candidate => subsequent.includes(candidate.localName ?? "")) ?? null);
  return node;
}
