import type { Attr, Element } from "@xmldom/xmldom";
import { children, relationshipNs } from "./xml";

/** @param node - Native element. @param names - Modeled local names. @param namespace - Default child namespace.
 * @param overrides - Child names with a different namespace. @returns Whether all children are unique and modeled. */
export function hasKnownChildren(node: Element, names: readonly string[], namespace = node.namespaceURI,
  overrides: Readonly<Record<string, string>> = {}): boolean {
  const members = children(node);
  return members.every(member => {
    const name = member.localName ?? "";
    return names.includes(name) && member.namespaceURI === (overrides[name] ?? namespace);
  }) && members.length === new Set(members.map(member => member.localName)).size;
}

/** @param node - Native element. @param names - Modeled unqualified attributes.
 * @param relationship - Whether the standard relationship ID is modeled.
 * @param additional - Explicitly handled namespaced attributes in this owner. @returns Whether all attributes are known. */
export function hasKnownAttributes(node: Element, names: readonly string[], relationship = false, additional?: (attribute: Attr) => boolean): boolean {
  return Array.from(node.attributes).every(attr => attr.namespaceURI === "http://www.w3.org/2000/xmlns/"
    || (!attr.namespaceURI && names.includes(attr.localName ?? attr.name))
    || (relationship && attr.namespaceURI === relationshipNs && attr.localName === "id")
    || additional?.(attr) === true);
}
