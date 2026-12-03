import { relationshipOfType, relationshipsPath } from "../opc/relationships";
import { children, contentTypeNs, packageRelationshipNs, parsePart, relationshipNs, rootOf, writePart } from "../opc/xml";
import type { XlsxPackage } from "./types";

/**
 * @param source - Original workbook relationships.
 * @param parts - Retained output package parts.
 * @returns Style part path, registering an unused destination when needed.
 */
export function registerXlsxStyles(source: XlsxPackage, parts: Record<string, Uint8Array>): string {
  const current = relationshipOfType(source.relationships, "styles")?.path;
  if (current) return current;

  const directory = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let filename = "styles.xml";
  for (let suffix = 2; parts[directory + filename]; suffix++) filename = `styles${suffix}.xml`;
  const path = directory + filename;
  const relPath = relationshipsPath(source.workbookPath);
  const rels = parsePart(parts[relPath], relPath);
  const relationships = rootOf(rels, packageRelationshipNs, "Relationships");
  const used = new Set(children(relationships).map(relation => relation.getAttribute("Id")));
  let serial = 1;
  while (used.has(`rId${serial}`)) serial++;
  const relationship = rels.createElementNS(packageRelationshipNs, "Relationship");
  relationship.setAttribute("Id", `rId${serial}`);
  relationship.setAttribute("Type", relationshipNs + "/styles");
  relationship.setAttribute("Target", filename);
  relationships.appendChild(relationship);
  parts[relPath] = writePart(rels);

  const types = parsePart(parts["[Content_Types].xml"], "[Content_Types].xml");
  const content = rootOf(types, contentTypeNs, "Types");
  const override = types.createElementNS(contentTypeNs, "Override");
  override.setAttribute("PartName", "/" + path);
  override.setAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml");
  content.appendChild(override);
  parts["[Content_Types].xml"] = writePart(types);
  return path;
}
