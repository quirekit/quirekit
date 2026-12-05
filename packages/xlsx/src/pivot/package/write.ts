import type { Element } from "@xmldom/xmldom";
import { planWorkbookPivot, sameWorkbookPivot, type WorkbookSnapshot } from "@quirekit/workbook";
import { editPartRelationships, relationshipsPath } from "../../opc/relationships";
import { child, children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import type { XlsxPackage } from "../../package/types";
import { writeXlsxPivotCache } from "../cache/write";
import { writeXlsxPivotDefinition } from "../definition/write";
import { pivotContentTypes, pivotRoles } from "../xml";
import { writeXlsxWorkbookSlicers } from "../slicer/write";
import type { XlsxSlicerWriteCache } from "../slicer/types";

/** @param before - Used baseline. @param after - Current workbook. @returns Whether native definition or cache data changed. */
export function sameXlsxPivots(before: WorkbookSnapshot | undefined, after: WorkbookSnapshot): boolean {
  const prior = before?.pivotTables ?? [], next = after.pivotTables ?? [];
  return prior.length === next.length && prior.every((table, index) => sameWorkbookPivot(table, next[index]!));
}

/** @param source - Original workbook and any owned pivot parts. @param parts - Mutable staging package.
 * @param workbook - Native workbook element. @param snapshot - Current definitions and source names.
 * @param sheetPaths - Native worksheet parts by stable identity. */
export function writeWorkbookPivots(source: XlsxPackage, parts: Record<string, Uint8Array>, workbook: Element,
  snapshot: WorkbookSnapshot, sheetPaths: ReadonlyMap<string, string>): void {
  const tables = snapshot.pivotTables ?? [];
  const currentNames = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet.name]));
  const renamed = source.baseline?.sheets.some(sheet => sheet.name !== currentNames.get(sheet.id)
    && tables.some(table => table.source.sheetId === sheet.id));
  if (!renamed && sameXlsxPivots(source.baseline, snapshot)) return;
  const document = workbook.ownerDocument!;
  const typesPath = "[Content_Types].xml";
  const typesXml = parsePart(parts[typesPath], typesPath);
  const types = rootOf(typesXml, contentTypeNs, "Types");
  const native = editPartRelationships(parts, source.workbookPath);
  const old = source.pivotGraph;
  const previousDirectory = child(workbook, "pivotCaches");
  if (previousDirectory) workbook.removeChild(previousDirectory);

  // Remove only the graph validated at import. Drawings, hyperlinks, and worksheet
  // registrations have already updated their own relationships on the same staging package.
  if (old) {
    for (const id of old.workbookRelations) native.remove(id);
    for (const [path, ids] of old.worksheetRelations) {
      if (!parts[relationshipsPath(path)]) continue;
      const relationships = editPartRelationships(parts, path);
      for (const id of ids) relationships.remove(id);
      relationships.write();
    }
    for (const path of old.parts) delete parts[path];
    for (const node of children(types, "Override")) {
      if (old.parts.has((node.getAttribute("PartName") ?? "").slice(1))) types.removeChild(node);
    }
  }
  const reserved = new Set(Object.keys(parts).map(path => path.toLowerCase()));
  const directory = document.createElementNS(spreadNs, "pivotCaches");
  const folder = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let serial = 1, nextCacheId = 1;
  /** @param stem - Directory and base name. @param type - Declared OPC type.
   * @returns Free native path isolated from all existing parts. */
  function allocate(stem: string, type: string): string {
    let path: string;
    do { path = folder + stem + serial++ + ".xml"; } while (reserved.has(path.toLowerCase()) || reserved.has(relationshipsPath(path).toLowerCase()));
    reserved.add(path.toLowerCase());
    const node = typesXml.createElementNS(contentTypeNs, "Override");
    node.setAttribute("PartName", "/" + path);
    node.setAttribute("ContentType", type);
    types.appendChild(node);
    return path;
  }
  const caches = new Map<string, { path: string; id: number; indexes: ReturnType<typeof writeXlsxPivotCache> }>();
  const tableCaches = new Map<string, XlsxSlicerWriteCache>();
  const sliced = new Set(tables.flatMap(table => table.slicers?.flatMap(group => group.reports) ?? []));
  for (const table of tables) {
    const sheetName = currentNames.get(table.source.sheetId);
    const sheetPath = sheetPaths.get(table.output.sheetId);
    if (!sheetName || !sheetPath) throw new Error("数据透视表缺少来源或输出工作表。");
    const { sheetId, startRow, startColumn } = table.output;
    const plan = planWorkbookPivot(table.cache, table, { sheetId, row: startRow, column: startColumn });
    // The native cache contains calculated definitions as well as shared items. Reports
    // with different formulas or expanded fields need independent caches.
    const key = JSON.stringify([table.source, table.cache, plan.dateFields, plan.numberFields, plan.memberFields, plan.layout.calculatedFields]);
    let cache = caches.get(key);
    if (!cache) {
      const path = allocate("pivotCache/pivotCacheDefinition", pivotContentTypes.cache);
      const records = allocate("pivotCache/pivotCacheRecords", pivotContentTypes.records);
      const id = nextCacheId++;
      cache = { path, id, indexes: writeXlsxPivotCache(parts, path, records, table, sheetName, plan, snapshot.dateSystem ?? "1900") };
      caches.set(key, cache);
      const entry = document.createElementNS(spreadNs, "pivotCache");
      entry.setAttribute("cacheId", String(id));
      entry.setAttributeNS(relationshipNs, "r:id", native.add(pivotRoles.cache, "/" + path));
      directory.appendChild(entry);
    }
    const path = allocate("pivotTables/pivotTable", pivotContentTypes.definition);
    const definition = editPartRelationships(parts, path);
    definition.add(pivotRoles.cache, "/" + cache.path);
    definition.write();
    const sheet = editPartRelationships(parts, sheetPath);
    sheet.add(pivotRoles.definition, "/" + path);
    sheet.write();
    if (sliced.has(table.id)) tableCaches.set(table.id, cache);
    parts[path] = writeXlsxPivotDefinition(path, table, cache.id, cache.indexes, plan, sliced.has(table.id));
  }
  if (tables.length) {
    const after = children(workbook).find(node => ["smartTagPr", "smartTagTypes", "webPublishing", "fileRecoveryPr", "webPublishObjects", "extLst"].includes(node.localName ?? ""));
    workbook.insertBefore(directory, after ?? null);
  }
  writeXlsxWorkbookSlicers(source, parts, workbook, sheetPaths, tables, tableCaches, allocate, native);
  native.write();
  parts[typesPath] = writePart(typesXml);
}
