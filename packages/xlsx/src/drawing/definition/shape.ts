import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, readIndex } from "../../opc/xml";
import { chartNamespace } from "../namespaces";

/** @param node - Standard string or numeric cache. @param numeric - Whether point values must be numbers.
 * @returns Whether refreshing the cache would replace only derived data. */
function isDerivedCache(node: Element, numeric: boolean): boolean {
  const count = child(node, "ptCount"), format = child(node, "formatCode");
  const size = readIndex(count, "val");
  const indexes = new Set<number>();
  if (size === undefined || !count || !hasKnownAttributes(node, [])
    || !hasKnownAttributes(count, ["val"]) || !hasKnownChildren(count, [])
    || (format && (!numeric || format.textContent !== "General" || !hasKnownAttributes(format, []) || !hasKnownChildren(format, [])))) return false;
  return children(node).every(member => {
    if (member.namespaceURI !== chartNamespace) return false;
    if (member === count || member === format) return true;
    const index = readIndex(member, "idx"), value = child(member, "v");
    if (member.localName !== "pt" || !value || index === undefined || index >= size || indexes.has(index)
      || !hasKnownAttributes(member, ["idx"]) || !hasKnownChildren(member, ["v"])
      || !hasKnownAttributes(value, []) || !hasKnownChildren(value, [])) return false;
    indexes.add(index);
    return !numeric || (Boolean(value.textContent?.trim()) && Number.isFinite(Number(value.textContent)));
  });
}

/** @param node - Native chart XML element. @returns Its modeled structure independent of prefixes and derived caches. */
export function chartShape(node: Element): unknown {
  const name = node.localName ?? "";
  const attrs = Array.from(node.attributes).filter(attr => attr.namespaceURI !== "http://www.w3.org/2000/xmlns/")
    .map(attr => [attr.namespaceURI ?? "", attr.localName, attr.value]).sort(([a, b], [c, d]) => `${a}:${b}`.localeCompare(`${c}:${d}`));
  let items = children(node);
  if (node.namespaceURI === chartNamespace && (name === "strRef" || name === "numRef")) {
    const numeric = name === "numRef";
    const caches = items.filter(part => part.namespaceURI === chartNamespace && part.localName === (numeric ? "numCache" : "strCache"));
    if (caches.length === 1 && isDerivedCache(caches[0]!, numeric)) items = items.filter(part => part !== caches[0]);
  }
  const text = items.length || (node.namespaceURI === chartNamespace && ["f", "strRef", "numRef"].includes(name)) ? "" : node.textContent ?? "";
  return [node.namespaceURI, name, attrs, text, items.map(chartShape)];
}
