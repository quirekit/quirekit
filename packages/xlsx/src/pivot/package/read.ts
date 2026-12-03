import type { Element } from "@xmldom/xmldom";
import { createWorkbookPivotStore, type WorkbookAppearance, type WorkbookPivotTable, type WorkbookSession, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { readRelationships, relationshipsPath } from "../../opc/relationships";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import type { PackageRelationship } from "../../opc/types";
import { child, parsePart, readIndex, relationshipNs, rootOf, spreadNs } from "../../opc/xml";
import { readXlsxPivotCache } from "../cache/read";
import { readXlsxPivotDefinition } from "../definition/read";
import type { XlsxPivotCache, XlsxPivotGraph } from "../types";
import { pivotContentTypes, pivotMembers, pivotRoles } from "../xml";
import { verifyXlsxPartOwnership } from "../../opc/ownership";

/** @param archive - Source ZIP parts. @param workbook - Workbook element. @param path - Workbook part.
 * @param relationships - Relationships owned by the workbook. @param sheets - Directory with stable worksheet IDs.
 * @param sheetPaths - Native part by sheet ID. @param dateSystem - Workbook calendar.
 * @param appearance - Native worksheet styles available for resolving clock caches.
 * @param restrictions - Reasons to preserve the original.
 * @returns Supported native PivotTables and their ownership. */
export function readXlsxPivotPackage(archive: Readonly<Record<string, Uint8Array>>, workbook: Element, path: string,
  relationships: ReadonlyMap<string, PackageRelationship>, sheets: readonly WorkbookWorksheetIdentity[],
  sheetPaths: ReadonlyMap<string, string>, dateSystem: WorkbookSession["dateSystem"],
  appearance: WorkbookAppearance, restrictions: Set<string>): { tables: readonly WorkbookPivotTable[]; graph?: XlsxPivotGraph } {
  const workbookRelations = new Set<string>();
  const worksheetRelations = new Map<string, Set<string>>();
  const ownedParts = new Set<string>();
  const owners = new Map<string, Set<string>>();
  const types = new Map<string, string>();
  const caches = new Map<number, { data: XlsxPivotCache; path: string }>();
  const names = new Map(sheets.map(sheet => [sheet.name.toUpperCase(), sheet.id]));
  const usedCaches = new Set<number>();
  const tables: WorkbookPivotTable[] = [];
  const cacheList = child(workbook, "pivotCaches");
  const nativeCaches = [...relationships.values()].filter(relation => relation.type === pivotRoles.cache);
  try {
    /** @param part - Related native part. @param owner - Parent part. @param type - Content type required to rewrite it. */
    function own(part: string, owner: string, type: string): void {
      const by = owners.get(part) ?? new Set<string>();
      if (by.has(owner) || types.has(part) && types.get(part) !== type) throw new Error("数据透视表部件所有权不唯一。");
      by.add(owner);
      owners.set(part, by);
      types.set(part, type);
      ownedParts.add(part);
    }

    for (const entry of pivotMembers(cacheList, "pivotCache")) {
      const id = readIndex(entry, "cacheId");
      const relation = relationships.get(entry.getAttributeNS(relationshipNs, "id") ?? "");
      if (id === undefined || caches.has(id) || !relation?.path || relation.type !== pivotRoles.cache
        || !hasKnownAttributes(entry, ["cacheId"], true) || !hasKnownChildren(entry, [])) throw new Error("数据透视表缓存关系无效。");
      const retained = readXlsxPivotCache(archive, relation.path, names, dateSystem, appearance);
      own(relation.path, path, pivotContentTypes.cache);
      own(retained.recordPart, relation.path, pivotContentTypes.records);
      ownedParts.add(relationshipsPath(relation.path));
      caches.set(id, { data: retained.data, path: relation.path });
      workbookRelations.add(relation.id);
    }
    if (workbookRelations.size !== nativeCaches.length) throw new Error("数据透视表缓存未登记在工作簿目录中。");

    for (const [sheetId, sheetPath] of sheetPaths) {
      const sheetLinks = relationshipsPath(sheetPath);
      if (!archive[sheetLinks]) continue;
      const links = readRelationships(parsePart(archive[sheetLinks], sheetLinks), sheetPath);
      for (const relation of links.values()) {
        if (relation.type !== pivotRoles.definition) continue;
        if (!relation.path || owners.has(relation.path)) throw new Error("工作表的数据透视表关系无效。");
        const definition = rootOf(parsePart(archive[relation.path], relation.path), spreadNs, "pivotTableDefinition");
        const id = readIndex(definition, "cacheId");
        const cache = id === undefined ? undefined : caches.get(id);
        const partRels = relationshipsPath(relation.path);
        const pivotLinks = readRelationships(parsePart(archive[partRels], partRels), relation.path);
        const pivotCache = [...pivotLinks.values()][0];
        if (!cache || pivotLinks.size !== 1 || pivotCache?.path !== cache.path || pivotCache.type !== pivotRoles.cache) {
          throw new Error("透视表定义与工作簿缓存不一致。");
        }
        own(relation.path, sheetPath, pivotContentTypes.definition);
        own(cache.path, relation.path, pivotContentTypes.cache);
        ownedParts.add(partRels);
        usedCaches.add(id!);
        tables.push(readXlsxPivotDefinition(definition, sheetId, cache.data));
        const managed = worksheetRelations.get(sheetPath) ?? new Set<string>();
        managed.add(relation.id);
        worksheetRelations.set(sheetPath, managed);
      }
    }
    if (usedCaches.size !== caches.size) throw new Error("存在未关联到工作表的数据透视表缓存。");
    if (!tables.length) return { tables: [] };
    verifyXlsxPartOwnership(archive, owners, types);
    return { tables: createWorkbookPivotStore(tables, sheets).list(), graph: { workbookRelations, worksheetRelations, parts: ownedParts } };
  } catch {
    restrictions.add("未支持的数据透视表、缓存或工作表关系");
    return { tables: [] };
  }
}
