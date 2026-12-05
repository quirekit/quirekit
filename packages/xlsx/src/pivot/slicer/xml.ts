import type { Element } from "@xmldom/xmldom";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import type { PackageRelationship } from "../../opc/types";
import { child, children, readIndex, relationshipNs, spreadNs } from "../../opc/xml";
import { pivotChild } from "../xml";

/** SpreadsheetML slicer vocabulary. */
export const slicerNs = "http://schemas.microsoft.com/office/spreadsheetml/2009/9/main";
/** Native relationship kind, part type and registry for each owner. */
export const slicerParts = {
  cache: { role: "http://schemas.microsoft.com/office/2007/relationships/slicerCache", type: "application/vnd.ms-excel.slicerCache+xml",
    uri: "{BBE1A952-AA13-448e-AADC-164F8A28A991}", list: "slicerCaches", entry: "slicerCache" },
  view: { role: "http://schemas.microsoft.com/office/2007/relationships/slicer", type: "application/vnd.ms-excel.slicer+xml",
    uri: "{A8765BA9-456A-4dab-B4F3-ACF838C121DE}", list: "slicerList", entry: "slicer" }
} as const;

const pivotCacheUri = "{725AE2AE-9491-48be-B2B4-4EB974FC3084}";

/** @param node - Workbook extension. @returns Whether the slicer graph reader owns its semantics. */
export function isXlsxSlicerCacheExtension(node: Element): boolean {
  return node.namespaceURI === spreadNs && node.localName === "ext"
    && node.getAttribute("uri")?.toUpperCase() === slicerParts.cache.uri.toUpperCase();
}

/** @param node - Worksheet extension. @returns Whether the slicer graph reader owns its semantics. */
export function isXlsxSlicerViewExtension(node: Element): boolean {
  return node.namespaceURI === spreadNs && node.localName === "ext" && node.getAttribute("uri") === slicerParts.view.uri;
}

/** @param owner - Workbook or worksheet root. @param kind - Its registry. @param relationships - Native local relationships.
 * @returns Verified relationships in registry order. */
export function readXlsxSlicerLinks(owner: Element, kind: keyof typeof slicerParts, relationships: ReadonlyMap<string, PackageRelationship>) {
  const { role, list, entry } = slicerParts[kind];
  const extensions = child(owner, "extLst");
  const owned = extensions ? children(extensions).filter(kind === "cache" ? isXlsxSlicerCacheExtension : isXlsxSlicerViewExtension) : [];
  const relations = [...relationships.values()].filter(relation => relation.type === role);
  if (!owned.length && !relations.length) return [];
  const extension = owned[0], registry = extension && child(extension, list);
  const entries = registry ? children(registry) : [];
  if (owned.length !== 1 || !registry || !hasKnownAttributes(extension!, ["uri"]) || !hasKnownChildren(extension!, [list], slicerNs)
    || !hasKnownAttributes(registry, []) || entries.length !== relations.length || !entries.length) throw unsupportedXlsxSlicer();
  const used = new Set<string>();
  return entries.map(node => {
    const id = node.getAttributeNS(relationshipNs, "id") ?? "";
    const relation = relationships.get(id);
    if (node.namespaceURI !== slicerNs || node.localName !== entry || !hasKnownAttributes(node, [], true) || !hasKnownChildren(node, [])
      || !relation?.path || relation.type !== role || used.has(id)) throw unsupportedXlsxSlicer();
    used.add(id);
    return { id, path: relation.path };
  });
}

/** @param owner - Workbook or worksheet root. @param kind - Slicer registry. @param ids - New relationship IDs, or empty to remove it. */
export function writeXlsxSlicerLinks(owner: Element, kind: keyof typeof slicerParts, ids: readonly string[]): void {
  const extensions = child(owner, "extLst");
  const previous = extensions && children(extensions).find(kind === "cache" ? isXlsxSlicerCacheExtension : isXlsxSlicerViewExtension);
  if (previous) extensions!.removeChild(previous);
  if (!ids.length) {
    if (previous && !children(extensions!).length) owner.removeChild(extensions!);
    return;
  }
  const { uri, list, entry } = slicerParts[kind];
  const root = pivotChild(extensions ?? pivotChild(owner, "extLst"), "ext", { uri });
  const registry = slicerChild(root, list);
  for (const id of ids) slicerChild(registry, entry).setAttributeNS(relationshipNs, "r:id", id);
}

/** @param owner - Ordinary pivot cache definition. @returns Extended identifier referenced by slicer caches, if present. */
export function readXlsxSlicerPivotCacheId(owner: Element): number | undefined {
  const list = child(owner, "extLst");
  if (!list) return;
  const ext = child(list, "ext"), extended = ext && child(ext, "pivotCacheDefinition");
  const id = extended && readIndex(extended, "pivotCacheId");
  if (!ext || ext.getAttribute("uri")?.toUpperCase() !== pivotCacheUri.toUpperCase() || !extended || id === undefined
    || !hasKnownChildren(list, ["ext"]) || !hasKnownAttributes(list, []) || !hasKnownChildren(ext, ["pivotCacheDefinition"], slicerNs)
    || !hasKnownAttributes(ext, ["uri"]) || !hasKnownAttributes(extended, ["pivotCacheId", "slicerData"]) || !hasKnownChildren(extended, [])
    || !["", "0", "false"].includes(extended.getAttribute("slicerData") ?? "")) throw unsupportedXlsxSlicer();
  return id;
}

/** @param owner - Cache definition for a local cell range. @param id - Positive x14 identifier. */
export function writeXlsxSlicerPivotCacheId(owner: Element, id: number): void {
  const ext = pivotChild(pivotChild(owner, "extLst"), "ext", { uri: pivotCacheUri });
  const definition = slicerChild(ext, "pivotCacheDefinition");
  definition.setAttribute("pivotCacheId", String(id));
  definition.setAttribute("slicerData", "0");
}

/** @param owner - Native parent. @param name - Slicer schema local name. @returns Appended x14 member. */
export function slicerChild(owner: Element, name: string): Element {
  const prefix = owner.namespaceURI === slicerNs && !owner.prefix ? "" : "x14:";
  const node = owner.ownerDocument!.createElementNS(slicerNs, prefix + name);
  owner.appendChild(node);
  return node;
}

/** @returns Import reason for a graph whose slicer semantics cannot be mapped safely. */
export function unsupportedXlsxSlicer(): Error {
  return new Error("切片器使用了未支持的缓存、关系或视图设置。");
}
