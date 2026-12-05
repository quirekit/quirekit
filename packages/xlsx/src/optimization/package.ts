import { relationshipsPath, readRelationships } from "../opc/relationships";
import { openArchive } from "../opc/archive";
import { child, children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs } from "../opc/xml";
import type { XlsxOptimizationPackage, XlsxOptimizationPart, XlsxOptimizationResult } from "./types";

const manifestPath = "[Content_Types].xml";
const rootRelsPath = relationshipsPath("");
const workbookRole = relationshipNs + "/officeDocument";
const worksheetRole = relationshipNs + "/worksheet";
const simpleRelationships = new Set([
  workbookRole, worksheetRole, ...["styles", "sharedStrings", "theme", "calcChain", "extended-properties", "custom-properties"].map(name => relationshipNs + "/" + name),
  "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties"
]);

/** @param parts - Expanded archive. @param path - Entry name from an actual workbook relationship.
 * @param name - Root element role. @returns XML with its workbook namespace confirmed. */
function nativePart(parts: Record<string, Uint8Array>, path: string, name: string): XlsxOptimizationPart {
  const xml = parsePart(parts[path], path);
  return { path, xml, root: rootOf(xml, spreadNs, name) };
}

/** @param source - Input bytes. @returns Optimization scope derived from workbook relationships and part types. */
export function readXlsxOptimizationPackage(source: Uint8Array): XlsxOptimizationPackage | { readonly limitation: NonNullable<XlsxOptimizationResult["limitation"]> } {
  const parts = openArchive(source);
  const manifest = rootOf(parsePart(parts[manifestPath], manifestPath), contentTypeNs, "Types");
  const rootRels = readRelationships(parsePart(parts[rootRelsPath], rootRelsPath), "");
  const workbookPath = [...rootRels.values()].find(relation => relation.type === workbookRole)?.path;
  if (!workbookPath) throw new Error("该文件没有可瘦身的 XLSX 工作簿。");
  const mediaTypes = children(manifest).map(element => element.getAttribute("ContentType") ?? "");
  const names = Object.keys(parts);
  const signature = [...rootRels.values()].some(relation => /\/digital-signature\//iu.test(relation.type))
    || names.some(path => /^_xmlsignatures\//iu.test(path)) || mediaTypes.some(type => /digital-signature/iu.test(type));
  const macros = names.some(path => /(?:vbaProject|\/macrosheets\/)/iu.test(path)) || mediaTypes.some(type => /macroEnabled|vbaProject/iu.test(type));
  const limitation: XlsxOptimizationResult["limitation"] = signature ? "signature" : macros ? "macro" : undefined;
  if (limitation) return { limitation };

  const workbook = nativePart(parts, workbookPath, "workbook");
  const relPath = relationshipsPath(workbookPath);
  const relations = readRelationships(parsePart(parts[relPath], relPath), workbookPath);
  const list = child(workbook.root, "sheets");
  if (!list) throw new Error("XLSX 缺少工作表列表。");
  const directory = children(list);
  const paths = new Set<string>();
  for (const element of directory) {
    if (element.namespaceURI !== spreadNs || element.localName !== "sheet") continue;
    const relation = relations.get(element.getAttributeNS(relationshipNs, "id") ?? "");
    if (relation?.type === worksheetRole && relation.path) paths.add(relation.path);
  }
  const sheets = [...paths].map(path => nativePart(parts, path, "worksheet"));

  // Renumbering global formats needs every potential consumer to be understood before any indexes change.
  const known = new Set([manifestPath, rootRelsPath, relPath]);
  const referencesKnown = [...rootRels.values(), ...relations.values()].every(({ path, type }) => {
    if (!path || !simpleRelationships.has(type)) return false;
    known.add(path);
    return true;
  });
  const completeDirectory = sheets.length === directory.length && [...relations.values()].every(relation =>
    relation.type !== worksheetRole || relation.path !== null && paths.has(relation.path));
  const styleLinks = [...relations.values()].filter(relation => relation.type === relationshipNs + "/styles");
  const stylePath = referencesKnown && completeDirectory && styleLinks.length === 1 && names.every(path => known.has(path))
    ? styleLinks[0]!.path : undefined;
  const styles = stylePath ? nativePart(parts, stylePath, "styleSheet") : undefined;
  return { parts, manifest, workbook, sheets, styles };
}
