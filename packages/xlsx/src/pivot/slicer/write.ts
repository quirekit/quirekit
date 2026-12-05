import type { Element } from "@xmldom/xmldom";
import { workbookPivotKey, workbookPivotSlicerFieldSettings, type WorkbookPivotTable } from "@quirekit/workbook";
import { strToU8 } from "fflate";
import { emuPerCssPixel } from "../../drawing/namespaces";
import { xlsxSlicerViewName } from "../../drawing/slicer/write";
import { editPartRelationships } from "../../opc/relationships";
import { child, children, parsePart, parseWorksheetPart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import type { XlsxPackage } from "../../package/types";
import { encodeXlsxText } from "../../worksheet/text";
import { pivotAttributes } from "../xml";
import { appendXlsxSlicerName, clearXlsxSlicerNames } from "./names";
import type { XlsxSlicerWriteCache } from "./types";
import { slicerChild, slicerNs, slicerParts, writeXlsxSlicerLinks, writeXlsxSlicerPivotCacheId } from "./xml";

/** @param path - Owned native part. @param tag - Root element name. @returns Its writable XML document. */
function newSlicerPart(path: string, tag: string) {
  return parsePart(strToU8(`<${tag} xmlns="${slicerNs}"/>`), path);
}

/** @param source - Verified original package. @param parts - Staged package entries.
 * @param workbook - Workbook part with the final worksheet directory. @param paths - Worksheet paths by session ID.
 * @param tables - Committed PivotTable catalog. @param caches - Serialized native cache for each linked report.
 * @param allocate - Reserves an OPC part with the given stem and content type.
 * @param native - Current workbook relationship writer. */
export function writeXlsxWorkbookSlicers(source: XlsxPackage, parts: Record<string, Uint8Array>, workbook: Element,
  paths: ReadonlyMap<string, string>, tables: readonly WorkbookPivotTable[], caches: ReadonlyMap<string, XlsxSlicerWriteCache>,
  allocate: (stem: string, type: string) => string, native: ReturnType<typeof editPartRelationships>): void {
  const groups = tables.flatMap(table => table.slicers?.map(group => ({ table, group })) ?? []);
  if (!groups.length && !source.pivotGraph?.slicerWorksheets?.size) return;
  clearXlsxSlicerNames(workbook, source.pivotGraph?.slicerNames?.values() ?? []);
  const pathIds = new Map(children(child(workbook, "sheets") ?? workbook, "sheet").map(node => [
    native.entries.get(node.getAttributeNS(relationshipNs, "id") ?? "")?.path, node.getAttribute("sheetId")
  ]));
  const byId = new Map(tables.map(table => [table.id, table])), extended = new Set<number>();
  const references: string[] = [];
  const sheetViews = new Map<string, { name: string; cache: string; caption: string; columnCount?: number; rowHeight: number }[]>();
  for (const { table, group } of groups) {
    const cache = caches.get(table.id), sourceName = table.cache.fields[group.field], indexes = cache?.indexes[group.field];
    if (!cache || !sourceName || !indexes || group.reports.some(id => caches.get(id) !== cache)) {
      throw new Error("切片器连接的透视表缺少同一原生缓存。");
    }
    if (!extended.has(cache.id)) {
      const xml = parsePart(parts[cache.path], cache.path);
      const definition = rootOf(xml, spreadNs, "pivotCacheDefinition");
      pivotAttributes(definition, { createdVersion: 5, refreshedVersion: 5 });
      writeXlsxSlicerPivotCacheId(definition, cache.id);
      parts[cache.path] = writePart(xml);
      extended.add(cache.id);
    }
    const name = source.pivotGraph?.slicerNames?.get(group.id) ?? "SlicerCache_" + group.id.replaceAll("-", "");
    appendXlsxSlicerName(workbook, name);
    const path = allocate("slicerCaches/slicerCache", slicerParts.cache.type);
    const document = newSlicerPart(path, "slicerCacheDefinition");
    const root = document.documentElement!;
    pivotAttributes(root, { name: encodeXlsxText(name), sourceName: encodeXlsxText(sourceName) });
    const reportList = slicerChild(root, "pivotTables");
    for (const id of group.reports) {
      const report = byId.get(id), owner = report && paths.get(report.output.sheetId);
      const tabId = owner && pathIds.get(owner);
      if (!report || !tabId) throw new Error("切片器链接的透视表缺少原生工作表标识。");
      pivotAttributes(slicerChild(reportList, "pivotTable"), { tabId, name: encodeXlsxText(report.name) });
    }
    const tabular = slicerChild(slicerChild(root, "data"), "tabular");
    pivotAttributes(tabular, { pivotCacheId: cache.id });
    const items = slicerChild(tabular, "items");
    pivotAttributes(items, { count: indexes.size });
    const filter = workbookPivotSlicerFieldSettings(table, group.field)?.filter;
    const selected = new Set(filter?.kind === "members" ? filter.items.map(workbookPivotKey) : []);
    for (const [key, index] of indexes) {
      const included = filter?.kind !== "members" || selected.has(key) === (filter.mode === "include");
      pivotAttributes(slicerChild(items, "i"), { x: index, s: included });
    }
    parts[path] = writePart(document);
    references.push(native.add(slicerParts.cache.role, "/" + path));
    for (const view of group.views) {
      const sheetId = view.anchor.sheetId, prior = source.drawingGraphs?.get(sheetId)?.slicers.find(frame => frame.id === view.id);
      const list = sheetViews.get(sheetId) ?? [];
      list.push({ name: encodeXlsxText(xlsxSlicerViewName(view, prior)), cache: encodeXlsxText(name), caption: encodeXlsxText(view.caption ?? sourceName),
        ...(view.columns !== undefined && { columnCount: view.columns }), rowHeight: Math.round((view.rowHeight ?? 24) * emuPerCssPixel) });
      sheetViews.set(sheetId, list);
    }
  }
  writeXlsxSlicerLinks(workbook, "cache", references);

  // Each worksheet owns one view part. The drawings and registrations address the same committed placements.
  for (const [id, owner] of paths) {
    const views = sheetViews.get(id);
    if (!views && !source.pivotGraph?.slicerWorksheets?.has(owner)) continue;
    const sheet = parseWorksheetPart(parts[owner], owner);
    let links: string[] = [];
    if (views) {
      const path = allocate("slicers/slicer", slicerParts.view.type);
      const document = newSlicerPart(path, "slicers");
      for (const view of views) pivotAttributes(slicerChild(document.documentElement!, "slicer"), view);
      parts[path] = writePart(document);
      const relationships = editPartRelationships(parts, owner);
      links = [relationships.add(slicerParts.view.role, "/" + path)];
      relationships.write();
    }
    writeXlsxSlicerLinks(sheet, "view", links);
    parts[owner] = writePart(sheet.ownerDocument!);
  }
}
