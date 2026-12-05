import type { Element } from "@xmldom/xmldom";
import { copyWorkbookPivotSlicerView, workbookPivotKey, workbookPivotSlicerFieldSettings,
  type WorkbookPivotSlicerView, type WorkbookPivotTable, type WorkbookPivotValue } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { emuPerCssPixel } from "../../drawing/namespaces";
import { slicerCompatibilityNs } from "../../drawing/slicer/xml";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, children, isTrue, parsePart, readIndex, rootOf } from "../../opc/xml";
import { decodeXlsxText } from "../../worksheet/text";
import type { XlsxSlicerReadSources } from "./types";
import { xlsxSlicerCacheIdentity } from "./names";
import { slicerNs, slicerParts, unsupportedXlsxSlicer } from "./xml";

/** @param node - Native slicer registry part. @param names - Allowed ordinary attributes. @returns Whether its metadata is modeled. */
function attrs(node: Element, names: readonly string[]): boolean {
  return hasKnownAttributes(node, names, false, attr => attr.localName === "Ignorable" && attr.namespaceURI === slicerCompatibilityNs);
}

/** @param node - Parent of a list. @param name - Expected child name. @returns A strictly typed list. */
function members(node: Element, name: string): Element[] {
  const items = children(node);
  if (items.some(item => item.localName !== name || item.namespaceURI !== slicerNs)
    || node.hasAttribute("count") && readIndex(node, "count") !== items.length) throw unsupportedXlsxSlicer();
  return items;
}

/** @param source - Entire native slicer and report graph. @param path - Workbook part URI.
 * @returns Pivot definitions with linked slicers and worksheet parts whose registry can be rewritten. */
export function readXlsxWorkbookSlicers(source: XlsxSlicerReadSources, path: string) {
  const { archive, slicerCaches, sheetPaths, drawings, own, link } = source;
  const caches = new Map<number, { id: number; fields: readonly string[]; shared: readonly (readonly WorkbookPivotValue[])[] }>();
  for (const [id, { data, extendedCacheId }] of source.caches) {
    if (extendedCacheId === undefined || extendedCacheId === 0) continue;
    if (caches.has(extendedCacheId)) throw unsupportedXlsxSlicer();
    caches.set(extendedCacheId, { id, fields: data.cache.fields, shared: data.shared });
  }
  const views = new Map<string, WorkbookPivotSlicerView[]>();
  const knownNames = new Set<string>();
  const worksheetParts = new Set<string>();
  for (const [sheetId, sheetPath] of sheetPaths) {
    const workbookDrawings = drawings.get(sheetId)?.slicers ?? [];
    const frames = new Map(workbookDrawings.map(frame => [frame.name.toUpperCase(), frame]));
    const links = source.sheetLinks.get(sheetId) ?? [];
    if (links.length > 1 || frames.size !== workbookDrawings.length) throw unsupportedXlsxSlicer();
    for (const entry of links) {
      const root = rootOf(parsePart(archive[entry.path], entry.path), slicerNs, "slicers");
      if (!attrs(root, [])) throw unsupportedXlsxSlicer();
      for (const node of members(root, "slicer")) {
        const name = decodeXlsxText(node.getAttribute("name") ?? "").toUpperCase();
        const frame = frames.get(name);
        const group = decodeXlsxText(node.getAttribute("cache") ?? "").toUpperCase();
        const caption = decodeXlsxText(node.getAttribute("caption") ?? "") || undefined;
        const columns = readIndex(node, "columnCount"), height = readIndex(node, "rowHeight");
        if (!group || !frame || knownNames.has(name) || !attrs(node, ["name", "cache", "caption", "columnCount", "rowHeight", "showCaption", "startItem"])
          || !hasKnownChildren(node, []) || !["", "1", "true"].includes(node.getAttribute("showCaption") ?? "")
          || !["", "0"].includes(node.getAttribute("startItem") ?? "")
          || node.hasAttribute("columnCount") && columns === undefined || height === undefined) throw unsupportedXlsxSlicer();
        const groupViews = views.get(group) ?? [];
        groupViews.push(copyWorkbookPivotSlicerView({ id: frame.id, anchor: frame.anchor, caption, columns, rowHeight: height / emuPerCssPixel }));
        views.set(group, groupViews);
        knownNames.add(name);
        frames.delete(name);
      }
      own(entry.path, sheetPath, slicerParts.view.type);
      link(sheetPath, entry.id);
      worksheetParts.add(sheetPath);
    }
    if (frames.size) throw unsupportedXlsxSlicer();
  }

  const bySheetAndName = new Map(source.reports.map(entry => [JSON.stringify([entry.table.output.sheetId, entry.table.name]), entry]));
  const owned = new Map<string, NonNullable<WorkbookPivotTable["slicers"]>[number][]>();
  const cacheNames = new Map<string, string>();
  for (const { link: entry, root, name } of slicerCaches) {
    const folded = name.toUpperCase(), groupViews = views.get(folded);
    const caption = decodeXlsxText(root.getAttribute("sourceName") ?? "");
    const connections = child(root, "pivotTables"), data = child(root, "data"), tabular = data && child(data, "tabular");
    const items = tabular && child(tabular, "items"), ext = child(root, "extLst");
    const nativeId = tabular && readIndex(tabular, "pivotCacheId"), cache = nativeId === undefined ? undefined : caches.get(nativeId);
    const field = cache?.fields.indexOf(caption) ?? -1;
    if (!groupViews?.length || !cache || field < 0 || !connections || !data || !tabular || !items
      || !attrs(root, ["name", "sourceName"]) || !hasKnownChildren(root, ["pivotTables", "data", "extLst"])
      || ext && (children(ext).length || !hasKnownAttributes(ext, [])) || !hasKnownAttributes(connections, [])
      || !hasKnownAttributes(data, []) || !hasKnownChildren(data, ["tabular"])
      || !hasKnownAttributes(tabular, ["pivotCacheId"]) || !hasKnownChildren(tabular, ["items"])
      || !hasKnownAttributes(items, ["count"])) throw unsupportedXlsxSlicer();
    const shared = cache.shared[field]!;
    const included = new Set<string>(), seen = new Set<number>();
    for (const item of members(items, "i")) {
      const index = readIndex(item, "x");
      if (index === undefined || index >= shared.length || seen.has(index) || !hasKnownChildren(item, [])
        || !hasKnownAttributes(item, ["x", "s"]) || !["", "0", "1", "false", "true"].includes(item.getAttribute("s") ?? "")) throw unsupportedXlsxSlicer();
      seen.add(index);
      if (isTrue(item.getAttribute("s"))) included.add(workbookPivotKey(shared[index]!));
    }
    if (seen.size !== shared.length) throw unsupportedXlsxSlicer();
    const reports = members(connections, "pivotTable").map(node => {
      const report = bySheetAndName.get(JSON.stringify([node.getAttribute("tabId"), decodeXlsxText(node.getAttribute("name") ?? "")]));
      if (!report || report.cacheId !== cache.id || !hasKnownAttributes(node, ["tabId", "name"]) || !hasKnownChildren(node, [])) throw unsupportedXlsxSlicer();
      const filter = workbookPivotSlicerFieldSettings(report.table, field)?.filter;
      const selected = new Set(filter?.kind === "members" ? filter.items.map(workbookPivotKey) : []);
      if (shared.some(value => {
        const key = workbookPivotKey(value);
        return included.has(key) !== (filter?.kind !== "members" || selected.has(key) === (filter.mode === "include"));
      })) throw unsupportedXlsxSlicer();
      return report.table.id;
    });
    if (!reports.length) throw unsupportedXlsxSlicer();
    const groups = owned.get(reports[0]!) ?? [];
    const id = xlsxSlicerCacheIdentity(name) ?? uuidv4();
    groups.push({ id, field, reports, views: groupViews });
    cacheNames.set(id, name);
    owned.set(reports[0]!, groups);
    views.delete(folded);
    own(entry.path, path, slicerParts.cache.type);
    link(undefined, entry.id);
  }
  if (views.size) throw unsupportedXlsxSlicer();
  const tables = source.reports.map(({ table }) => owned.has(table.id) ? { ...table, slicers: owned.get(table.id)! } : table);
  return { tables, worksheetParts, cacheNames };
}
