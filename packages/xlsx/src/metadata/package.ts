import { strToU8 } from "fflate";
import { retainedXlsxRelationshipTargets } from "../image/relationships";
import { editPartRelationships, relationshipsPath } from "../opc/relationships";
import type { PackageRelationship } from "../opc/types";
import { children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../opc/xml";
import { appendXlsxDynamicArrayMetadata, readXlsxDynamicArrayMetadata } from "./dynamic-array";

const metadataRole = relationshipNs + "/sheetMetadata";
const contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheetMetadata+xml";
const manifestPath = "[Content_Types].xml";

/** @param parts - Native parts. @param relations - Workbook relationship table. @param workbook - Owning workbook path.
 * @returns Array metadata and its owned relationship when all records have defined owners. */
export function readXlsxArrayMetadataPart(parts: Readonly<Record<string, Uint8Array>>, relations: ReadonlyMap<string, PackageRelationship>, workbook: string) {
  const matches = [...relations.values()].filter(relation => relation.type === metadataRole);
  const relation = matches.length === 1 ? matches[0] : undefined;
  const path = relation?.path;
  if (!relation || !path) return;
  try {
    const decoded = readXlsxDynamicArrayMetadata(rootOf(parsePart(parts[path], path), spreadNs, "metadata"));
    if (!decoded) return;
    const foreign = retainedXlsxRelationshipTargets(parts, relationshipsPath(workbook));
    const owned = decoded.exclusive && foreign && !foreign.has(path) && !parts[relationshipsPath(path)]
      && [...relations.values()].every(other => other === relation || other.path !== path);
    return { indexes: decoded.indexes, relation, owned: Boolean(owned) };
  } catch { return undefined; }
}

/** @param parts - Staged archive. @param workbook - Owning workbook part. @param relation - Exclusively dynamic source metadata. */
export function removeXlsxArrayMetadataPart(parts: Record<string, Uint8Array>, workbook: string, relation: PackageRelationship | undefined): void {
  const path = relation?.path;
  if (!relation || !path) return;
  const links = editPartRelationships(parts, workbook);
  links.remove(relation.id);
  links.write();
  const manifest = parsePart(parts[manifestPath], manifestPath);
  const types = rootOf(manifest, contentTypeNs, "Types");
  for (const entry of children(types, "Override")) {
    if (entry.getAttribute("PartName") === "/" + path) types.removeChild(entry);
  }
  delete parts[path];
  parts[manifestPath] = writePart(manifest);
}

/** @param parts - Staged archive, including any rebuilt image metadata. @param workbook - Owning workbook part. */
export function writeXlsxArrayMetadataPart(parts: Record<string, Uint8Array>, workbook: string): void {
  const links = editPartRelationships(parts, workbook);
  const metadata = [...links.entries.values()].find(relation => relation.type === metadataRole);
  if (metadata?.path) {
    const document = parsePart(parts[metadata.path], metadata.path);
    appendXlsxDynamicArrayMetadata(rootOf(document, spreadNs, "metadata"));
    parts[metadata.path] = writePart(document);
    return;
  }
  const base = workbook.slice(0, workbook.lastIndexOf("/") + 1);
  const manifest = parsePart(parts[manifestPath], manifestPath);
  const types = rootOf(manifest, contentTypeNs, "Types");
  const reserved = new Set([...Object.keys(parts), ...children(types, "Override").map(entry => entry.getAttribute("PartName")?.slice(1) ?? "")]
    .map(path => path.toLowerCase()));
  let relative = "metadata.xml";
  for (let suffix = 1; reserved.has((base + relative).toLowerCase()) || reserved.has(relationshipsPath(base + relative).toLowerCase()); suffix++) {
    relative = "metadata" + suffix + ".xml";
  }
  const path = base + relative;
  const document = parsePart(strToU8('<metadata xmlns="' + spreadNs + '"/>'), path);
  appendXlsxDynamicArrayMetadata(rootOf(document, spreadNs, "metadata"));
  parts[path] = writePart(document);
  const override = manifest.createElementNS(contentTypeNs, "Override");
  override.setAttribute("PartName", "/" + path);
  override.setAttribute("ContentType", contentType);
  types.appendChild(override);
  parts[manifestPath] = writePart(manifest);
  links.add(metadataRole, relative);
  links.write();
}
