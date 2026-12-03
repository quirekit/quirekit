import type { Element } from "@xmldom/xmldom";
import type { PackageRelationship } from "../opc/types";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { child, children, parsePart, readIndex, relationshipNs, rootOf } from "../opc/xml";
import { relationshipsPath } from "../opc/relationships";
import { readXlsxDynamicArrayMetadata, xlsxMetadataFlags } from "../metadata/dynamic-array";
import { xlsxImageMetadataExtension, xlsxImageMetadataName, xlsxRichValueNs, xlsxRichValueRelationNs, xlsxRichValueTypeNs } from "./native";

/** @param root - Sheet metadata root. @returns Whether every metadata record is the modeled rich image mapping. */
export function ownsExcelImageMetadata(root: Element): boolean {
  const types = child(root, "metadataTypes"), values = child(root, "valueMetadata");
  const arrays = readXlsxDynamicArrayMetadata(root);
  const futures = children(root, "futureMetadata").filter(node => node.getAttribute("name") === xlsxImageMetadataName);
  const future = futures.length === 1 && futures[0];
  const typeList = types && countedChildren(types, "metadataType");
  const typeIndex = typeList ? typeList.findIndex(node => node.getAttribute("name") === xlsxImageMetadataName) : -1;
  const type = typeList && typeList[typeIndex];
  const members = children(root);
  const known = arrays ? members.length === 5 && members.every(node => node.namespaceURI === root.namespaceURI
    && ["metadataTypes", "futureMetadata", "valueMetadata", "cellMetadata"].includes(node.localName ?? ""))
    : hasKnownChildren(root, ["metadataTypes", "futureMetadata", "valueMetadata"]);
  if (!type || !types || !future || !values || !known || !hasKnownAttributes(root, [])
    || !hasKnownAttributes(types, ["count"]) || typeList!.length !== (arrays ? 2 : 1)
    || !hasKnownAttributes(type, xlsxMetadataFlags) || !hasKnownChildren(type, [])
    || type.getAttribute("cellMeta") === "1" || type.getAttribute("cellMeta") === "true"
    || !hasKnownAttributes(future, ["name", "count"]) || future.getAttribute("name") !== xlsxImageMetadataName
    || !hasKnownAttributes(values, ["count"])) return false;

  return countedChildren(future, "bk").every(block => {
    const extensionList = child(block, "extLst"), extension = extensionList && child(extensionList, "ext");
    const richBlock = extension && child(extension, "rvb");
    return Boolean(richBlock && extension && extensionList && hasKnownAttributes(block, [])
      && hasKnownChildren(block, ["extLst"]) && hasKnownAttributes(extensionList, []) && hasKnownChildren(extensionList, ["ext"])
      && hasKnownAttributes(extension, ["uri"]) && extension.getAttribute("uri")?.toLowerCase() === xlsxImageMetadataExtension
      && hasKnownChildren(extension, ["rvb"], extension.namespaceURI, { rvb: xlsxRichValueNs })
      && hasKnownAttributes(richBlock, ["i"]) && hasKnownChildren(richBlock, []) && readIndex(richBlock, "i") !== undefined);
  }) && countedChildren(values, "bk").every(block => {
    const record = child(block, "rc");
    return Boolean(record && hasKnownAttributes(block, []) && hasKnownChildren(block, ["rc"])
      && hasKnownAttributes(record, ["t", "v"]) && hasKnownChildren(record, []) && readIndex(record, "t") === typeIndex + 1
      && readIndex(record, "v") !== undefined);
  });
}

/** @param root - Native rich part container. @param name - Name repeated in source order.
 * @returns All modeled entries, or throws before ownership can be assigned to a malformed graph. */
export function countedChildren(root: Element, name: string): Element[] {
  const all = children(root);
  if (!all.every(node => node.localName === name && node.namespaceURI === root.namespaceURI)
    || root.hasAttribute("count") && readIndex(root, "count") !== all.length) throw new Error("格内图片元数据包含额外部件。");
  return all;
}

/** @param relations - Rich value relationship ordinal entries. @param attributesOwner - Native image relationship root.
 * @param source - Image-owned relationship table. @returns Whether all edges are local raster links. */
export function ownsExcelImageRelations(relations: readonly Element[], attributesOwner: Element,
  source: ReadonlyMap<string, PackageRelationship>): boolean {
  if (!hasKnownAttributes(attributesOwner, []) || relations.length !== source.size) return false;
  const used = new Set<string>();
  for (const entry of relations) {
    const id = entry.getAttributeNS(relationshipNs, "id");
    const relation = id && source.get(id);
    if (!id || used.has(id) || !relation || !relation.path || relation.type !== relationshipNs + "/image"
      || entry.namespaceURI !== xlsxRichValueRelationNs || !hasKnownAttributes(entry, [], true) || !hasKnownChildren(entry, [])) return false;
    used.add(id);
  }
  return true;
}

/** @param parts - Retained archive. @param part - Optional types part.
 * @returns Whether it has only type-wide settings and no other modeled or foreign rich values. */
export function ownsOptionalExcelImageTypes(parts: Readonly<Record<string, Uint8Array>>, part: PackageRelationship | undefined): boolean {
  if (!part) return true;
  if (!part.path || parts[relationshipsPath(part.path)]) return false;
  const root = rootOf(parsePart(parts[part.path], part.path), xlsxRichValueTypeNs, "rvTypesInfo");
  return hasKnownChildren(root, ["global"]);
}
