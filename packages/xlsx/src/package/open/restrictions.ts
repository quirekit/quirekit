import type { Element } from "@xmldom/xmldom";
import { commentRoles } from "../../comments/xml";
import type { PackageRelationship } from "../../opc/types";
import { child, children } from "../../opc/xml";
import { pivotRoles } from "../../pivot/xml";
import { slicerParts } from "../../pivot/slicer/xml";
import { featurePropertyRelationship } from "../../styles/checkbox/bags";
import { hasKnownWorkbookExtensions } from "../extensions";

/** @param parts - Source ZIP entries. @param workbook - Workbook part. @param relationships - Native relationship directory.
 * @param imageRoles - Relationships recognized by the image reader. @param externalRelationshipIds - Supported external cache relationships.
 * @param arrayMetadataRelationshipId - Recognized array metadata relation.
 * @param restrictions - Reasons for original-only access. @param worksheetRestrictions - Separate sheet directory limitations. */
export function noteXlsxWorkbookRestrictions(parts: Readonly<Record<string, Uint8Array>>, workbook: Element,
  relationships: ReadonlyMap<string, PackageRelationship>, imageRoles: ReadonlySet<string>, externalRelationshipIds: ReadonlySet<string> | undefined,
  arrayMetadataRelationshipId: string | undefined, restrictions: Set<string>, worksheetRestrictions: Set<string>): void {
  if (Object.keys(parts).some(path => /vbaProject|^_xmlsignatures\//iu.test(path))) restrictions.add("宏或数字签名");
  for (const relation of relationships.values()) {
    if (imageRoles.has(relation.id) || externalRelationshipIds?.has(relation.id) || relation.type === pivotRoles.cache
      || relation.type === commentRoles.people || relation.type === slicerParts.cache.role) continue;
    if (relation.type !== featurePropertyRelationship && !/\/(worksheet|sharedStrings|styles|theme|calcChain|sheetMetadata)$/u.test(relation.type)) restrictions.add("专用工作簿部件");
    if (relation.type.endsWith("/sheetMetadata") && arrayMetadataRelationshipId !== relation.id) restrictions.add("动态数组元数据");
  }
  const protection = child(workbook, "workbookProtection");
  // Some producers serialize an empty placeholder even when the workbook is unlocked.
  if (protection && (protection.hasAttributes() || children(protection).length)) restrictions.add("工作簿保护");
  if (!hasKnownWorkbookExtensions(workbook)) restrictions.add("工作簿扩展");
  if (child(workbook, "customWorkbookViews")) worksheetRestrictions.add("自定义工作簿视图");
}
