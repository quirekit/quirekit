import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import type { PackageRelationship } from "../../opc/types";
import { child, children, parsePart, rootOf } from "../../opc/xml";
import { featurePropertyNs, readXlsxComplement } from "./style";
import type { XlsxCheckboxStyles } from "./types";

/** Workbook to feature-property-bag relationship type. */
export const featurePropertyRelationship = "http://schemas.microsoft.com/office/2022/11/relationships/FeaturePropertyBag";
/** Feature property bag content type from the XLSX workbook format. */
export const featurePropertyContentType = "application/vnd.ms-excel.featurepropertybag+xml";
/** Minimal empty checkbox graph and its mapper entry at index zero. */
export const checkboxFeatureXml = `<FeaturePropertyBags xmlns="${featurePropertyNs}"><bag type="Checkbox"/><bag type="XFControls"><bagId k="CellControl">0</bagId></bag><bag type="XFComplement"><bagId k="XFControls">1</bagId></bag><bag type="XFComplements" extRef="XFComplementsMapperExtRef"><a k="MappedFeaturePropertyBags"><bagId>2</bagId></a></bag></FeaturePropertyBags>`;

/** @param node - Feature bag reference. @returns A nonnegative integer reference. */
function reference(node: Element | undefined): number | undefined {
  const value = node?.textContent?.trim();
  if (!value || !/^\d+$/u.test(value) || !Number.isSafeInteger(Number(value))) return undefined;
  return Number(value);
}

/** @param parts - Retained package. @param relationships - Workbook relationships.
 * @param stylesheet - Native styles used by cells. @param restrictions - Package write restrictions.
 * @returns Known native checkbox styles, when the graph can be decoded. */
export function readXlsxCheckboxStyles(
  parts: Readonly<Record<string, Uint8Array>>, relationships: ReadonlyMap<string, PackageRelationship>,
  stylesheet: Element | undefined, restrictions: Set<string>
): XlsxCheckboxStyles | undefined {
  const native = [...relationships.values()].filter(rel => rel.type === featurePropertyRelationship);
  const xfs = stylesheet && child(stylesheet, "cellXfs");
  const entries = xfs ? children(xfs, "xf") : [];
  const used = entries.map(readXlsxComplement);
  const bases = stylesheet && child(stylesheet, "cellStyleXfs");
  if (bases && children(bases, "xf").some(xf => readXlsxComplement(xf) !== null)) restrictions.add("继承的单元格控件");
  if (!native.length && used.every(index => index === null)) return;
  try {
    const path = native[0]?.path;
    if (native.length !== 1 || !path) throw new Error("Unsupported feature property part");
    const root = rootOf(parsePart(parts[path], path), featurePropertyNs, "FeaturePropertyBags");
    const bags = children(root);
    const seen = new Set<Element>();
    const mappers = bags.filter(node => node.getAttribute("type") === "XFComplements");
    const [mapper] = mappers;
    if (!mapper || mappers.length !== 1 || mapper.getAttribute("extRef") !== "XFComplementsMapperExtRef"
      || !hasKnownAttributes(mapper, ["type", "extRef"]) || !hasKnownChildren(mapper, ["a"], featurePropertyNs)) throw new Error("Invalid mapper");
    seen.add(mapper);
    const mapping = child(mapper, "a");
    if (!mapping || !hasKnownAttributes(mapping, ["k"]) || mapping.getAttribute("k") !== "MappedFeaturePropertyBags") throw new Error("Invalid mapper key");
    const indices = children(mapping);
    if (!indices.length) throw new Error("Missing checkbox complement");
    const supported = new Set<number>();
    for (const [index, node] of indices.entries()) {
      if (node.localName !== "bagId" || node.namespaceURI !== featurePropertyNs || !hasKnownAttributes(node, []) || children(node).length) continue;
      const complement = reference(node);
      const controls = resolve(bags, complement, "XFComplement", "XFControls", seen);
      const checkbox = resolve(bags, controls, "XFControls", "CellControl", seen);
      const control = checkbox === undefined ? undefined : bags[checkbox];
      if (!control || control.localName !== "bag" || control.namespaceURI !== featurePropertyNs || control.getAttribute("type") !== "Checkbox"
        || !hasKnownAttributes(control, ["type"]) || children(control).length) continue;
      seen.add(control);
      supported.add(index);
    }
    if (seen.size !== bags.length || supported.size !== indices.length || used.some(index => index !== null && (index === undefined || !supported.has(index)))) {
      restrictions.add("暂未支持的单元格控件");
    }
    const complement = supported.values().next().value;
    if (complement === undefined) throw new Error("Missing checkbox style");
    return { complement, indexes: new Set(used.flatMap((index, i) => index != null && supported.has(index) ? [i] : [])) };
  } catch {
    restrictions.add("暂未支持的单元格控件");
    return undefined;
  }
}

/** @param bags - Zero-based feature property bag table. @param index - Referenced bag. @param type - Required bag type.
 * @param key - Expected relationship key. @param seen - Known graph nodes. @returns The dependent bag index. */
function resolve(bags: readonly Element[], index: number | undefined, type: string, key: string, seen: Set<Element>): number | undefined {
  const bag = index === undefined ? undefined : bags[index];
  if (!bag || bag.localName !== "bag" || bag.namespaceURI !== featurePropertyNs || bag.getAttribute("type") !== type
    || !hasKnownAttributes(bag, ["type"]) || !hasKnownChildren(bag, ["bagId"], featurePropertyNs)) return;
  const childRef = child(bag, "bagId");
  if (!childRef || childRef.getAttribute("k") !== key || !hasKnownAttributes(childRef, ["k"]) || children(childRef).length) return;
  seen.add(bag);
  return reference(childRef);
}
