import { strToU8 } from "fflate";
import { relationshipsPath } from "../opc/relationships";
import { children, contentTypeNs, packageRelationshipNs, parsePart, rootOf, writePart } from "../opc/xml";
import { checkboxFeatureXml, featurePropertyContentType, featurePropertyRelationship } from "../styles/checkbox/bags";
import type { XlsxPackage } from "./types";

/** @param source - Package and recognized source graph. @param parts - Output archive.
 * @returns Usable native checkbox XF complement mapper index. */
export function registerXlsxCheckboxes(source: XlsxPackage, parts: Record<string, Uint8Array>): number {
  if (source.checkboxStyles) return source.checkboxStyles.complement;
  const directory = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let target = "featurePropertyBag/featurePropertyBag.xml";
  for (let suffix = 2; parts[directory + target]; suffix++) target = `featurePropertyBag/featurePropertyBag${suffix}.xml`;
  const path = directory + target;
  const relPath = relationshipsPath(source.workbookPath);
  const rels = parsePart(parts[relPath], relPath);
  const root = rootOf(rels, packageRelationshipNs, "Relationships");
  const used = new Set(children(root).map(relation => relation.getAttribute("Id")));
  let serial = 1;
  while (used.has(`rId${serial}`)) serial++;
  const relationship = rels.createElementNS(packageRelationshipNs, "Relationship");
  relationship.setAttribute("Id", `rId${serial}`);
  relationship.setAttribute("Type", featurePropertyRelationship);
  relationship.setAttribute("Target", target);
  root.appendChild(relationship);
  parts[relPath] = writePart(rels);

  const types = parsePart(parts["[Content_Types].xml"], "[Content_Types].xml");
  const content = rootOf(types, contentTypeNs, "Types");
  const override = types.createElementNS(contentTypeNs, "Override");
  override.setAttribute("PartName", "/" + path);
  override.setAttribute("ContentType", featurePropertyContentType);
  content.appendChild(override);
  parts["[Content_Types].xml"] = writePart(types);
  parts[path] = strToU8(checkboxFeatureXml);
  return 0;
}
