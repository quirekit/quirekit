import type { Element } from "@xmldom/xmldom";
import type { WorkbookCellImage } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../opc/shape";
import { readRelationships, relationshipsPath } from "../opc/relationships";
import type { PackageRelationship } from "../opc/types";
import { child, children, parsePart, readIndex, relationshipNs, rootOf, spreadNs } from "../opc/xml";
import { decodeXlsxText } from "../worksheet/text";
import { xlsxImageMetadataExtension as richMetadataExtension, xlsxImageMetadataName as valueMetadataName, xlsxImageRoles,
  xlsxRichValueNs as richNs, xlsxRichValueRelationNs as richRelNs } from "./native";
import { countedChildren, ownsExcelImageMetadata, ownsExcelImageRelations, ownsOptionalExcelImageTypes } from "./ownership";
import { retainedXlsxRelationshipTargets } from "./relationships";
import type { XlsxExcelImages, XlsxImageAssetReader } from "./types";

/** @param parts - Native package entries. @param workbookRelations - Workbook part relationships.
 * @param readAsset - Local raster resolver. @param workbookPath - Owner of workbook-level relationships. @returns Indexed images and original parts when all their semantics are supported. */
export function readExcelCellImages(parts: Readonly<Record<string, Uint8Array>>, workbookRelations: ReadonlyMap<string, PackageRelationship>,
  readAsset: XlsxImageAssetReader, workbookPath: string): XlsxExcelImages {
  const byRole = new Map<string, PackageRelationship>();
  for (const relation of workbookRelations.values()) {
    if (!Object.values<string>(xlsxImageRoles).includes(relation.type)) continue;
    if (!relation.path || byRole.has(relation.type)) throw new Error("无法定位 XLSX 格内图片部件。");
    byRole.set(relation.type, relation);
  }
  const metadataPath = byRole.get(xlsxImageRoles.metadata)?.path;
  const relationshipsOwner = byRole.get(xlsxImageRoles.relations)?.path;
  const valuesPath = byRole.get(xlsxImageRoles.values)?.path;
  const structuresPath = byRole.get(xlsxImageRoles.structures)?.path;
  if (!metadataPath || !relationshipsOwner || !valuesPath || !structuresPath) throw new Error("XLSX 缺少格内图片部件。");
  const metadata = rootOf(parsePart(parts[metadataPath], metadataPath), spreadNs, "metadata");
  const imageRelations = rootOf(parsePart(parts[relationshipsOwner], relationshipsOwner), richRelNs, "richValueRels");
  const values = rootOf(parsePart(parts[valuesPath], valuesPath), richNs, "rvData");
  const structures = rootOf(parsePart(parts[structuresPath], structuresPath), richNs, "rvStructures");
  const relationshipPath = relationshipsPath(relationshipsOwner);
  const relationships = readRelationships(parsePart(parts[relationshipPath], relationshipPath), relationshipsOwner);

  // These arrays preserve documented record ordinals even when an individual slot is unsupported.
  const relationNodes = children(imageRelations, "rel");
  const local = relationNodes.map(entry => entry.namespaceURI === richRelNs
    ? readAsset(relationships.get(entry.getAttributeNS(relationshipNs, "id") ?? "")) : undefined);
  const structureNodes = children(structures, "s");
  const schemas = structureNodes.map(entry => {
    if (entry.namespaceURI !== richNs || entry.getAttribute("t") !== "_localImage") return undefined;
    const keys = children(entry, "k");
    const targets = keys.filter(key => key.getAttribute("n") === "_rvRel:LocalImageIdentifier");
    if (targets.length !== 1 || targets[0]!.namespaceURI !== richNs || targets[0]!.getAttribute("t") !== "i") return undefined;
    /** @param name - Supported key name. @param type - Native key type. @returns Its ordinal or -1. */
    const position = (name: string, type: string) => keys.findIndex(key => key.namespaceURI === richNs
      && key.getAttribute("n") === name && key.getAttribute("t") === type);
    const image = keys.indexOf(targets[0]!), alt = position("Text", "s"), origin = position("CalcOrigin", "i");
    const portable = hasKnownAttributes(entry, ["t"]) && keys.length === children(entry).length
      && keys.length === 1 + (alt >= 0 ? 1 : 0) + (origin >= 0 ? 1 : 0)
      && keys.every(key => hasKnownAttributes(key, ["n", "t"]) && hasKnownChildren(key, []));
    return { image, alt, origin, length: keys.length, portable };
  });
  const valueNodes = children(values, "rv");
  let everyValuePortable = true;
  const images = valueNodes.map(entry => {
    const index = readIndex(entry, "s");
    const schema = index === undefined ? undefined : schemas[index];
    if (!schema || entry.namespaceURI !== richNs) return undefined;
    const values = children(entry, "v");
    const reference = values[schema.image];
    const id = reference?.namespaceURI === richNs && reference.textContent;
    const asset = id && /^\d+$/u.test(id) ? local[Number(id)] : undefined;
    if (!asset) return undefined;
    const text = values[schema.alt];
    const rawAlt = text?.namespaceURI === richNs && text.textContent;
    const alt = rawAlt ? decodeXlsxText(rawAlt) : "";
    everyValuePortable &&= schema.portable && values.length === schema.length && values.length === children(entry).length
      && (schema.origin < 0 || values[schema.origin]?.textContent === "5")
      && hasKnownAttributes(entry, ["s"]) && values.every(value => value.namespaceURI === richNs && hasKnownAttributes(value, []) && hasKnownChildren(value, []))
      && alt.length <= 32767;
    return Object.freeze({ asset, ...(alt && { alt }) });
  });
  const records = readImageMetadata(metadata, images);
  let owned: XlsxExcelImages["owned"];
  // Preview survives unusual metadata. Write authority requires a fully modeled, exclusively owned graph.
  try {
    const candidate = [...byRole.values()];
    const paths = new Set(candidate.map(({ path }) => path));
    const externalTargets = retainedXlsxRelationshipTargets(parts, relationshipsPath(workbookPath));
    if (externalTargets && paths.size === candidate.length && [...paths].every(path => path && !externalTargets.has(path))
      && [...workbookRelations.values()].every(entry => !paths.has(entry.path) || byRole.get(entry.type) === entry)
      && candidate.every(({ path }) => path === relationshipsOwner || !parts[relationshipsPath(path!)])
      && hasKnownAttributes(values, ["count"]) && hasKnownAttributes(structures, ["count"])
      && countedChildren(values, "rv").length === valueNodes.length && countedChildren(structures, "s").length === structureNodes.length
      && everyValuePortable && schemas.every(schema => schema?.portable) && images.every(Boolean) && records.length > 0 && records.every(Boolean)
      && local.every(Boolean) && countedChildren(imageRelations, "rel").length === relationNodes.length
      && ownsExcelImageRelations(relationNodes, imageRelations, relationships) && ownsExcelImageMetadata(metadata)
      && ownsOptionalExcelImageTypes(parts, byRole.get(xlsxImageRoles.types))) {
      owned = { roles: candidate, relationPath: relationshipsOwner, media: [...new Set([...relationships.values()].flatMap(({ path }) => path ? [path] : []))] };
    }
  } catch { /* Unmodeled XML contributes only a source preview. */ }
  return { images: records, owned };
}

/** @param metadata - Workbook's sheet metadata. @param images - The rich value table, with unsupported slots.
 * @returns Values resolved from each metadata block through the rich future metadata index. */
function readImageMetadata(metadata: Element, images: readonly (WorkbookCellImage | undefined)[]): readonly (WorkbookCellImage | undefined)[] {
  const types = child(metadata, "metadataTypes");
  const values = child(metadata, "valueMetadata");
  const catalogs = children(metadata, "futureMetadata").filter(node => node.namespaceURI === spreadNs
    && node.getAttribute("name") === valueMetadataName);
  if (!types || !values || catalogs.length !== 1) return [];
  const typeNames = children(types, "metadataType").map(node => node.namespaceURI === spreadNs && node.getAttribute("name"));
  const catalog = children(catalogs[0]!, "bk").map(block => {
    const list = child(block, "extLst");
    if (!list || block.namespaceURI !== spreadNs) return undefined;
    const extension = children(list, "ext").find(node => node.namespaceURI === spreadNs
      && node.getAttribute("uri")?.toLowerCase() === richMetadataExtension);
    const value = extension && child(extension, "rvb");
    const index = value?.namespaceURI === richNs ? readIndex(value, "i") : undefined;
    return index === undefined ? undefined : images[index];
  });
  return children(values, "bk").map(block => {
    if (block.namespaceURI !== spreadNs) return undefined;
    const records = children(block, "rc").filter(node => node.namespaceURI === spreadNs
      && typeNames[(readIndex(node, "t") ?? 0) - 1] === valueMetadataName);
    const index = records.length === 1 ? readIndex(records[0], "v") : undefined;
    return index === undefined ? undefined : catalog[index];
  });
}
