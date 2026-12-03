import type { Element } from "@xmldom/xmldom";
import { sameWorkbookNamedViews, type WorkbookNamedSheetView, type WorkbookSnapshot } from "@quirekit/workbook";
import { strToU8 } from "fflate";
import { v4 as uuidv4 } from "uuid";
import { editPartRelationships } from "../../../opc/relationships";
import { children, contentTypeNs, parsePart, rootOf, writePart } from "../../../opc/xml";
import type { XlsxPackage } from "../../../package/types";
import { writeXlsxDifferential } from "../../../styles/differential";
import { makeXlsxAutoFilter } from "../../filters/write";
import { writeXlsxNamedViewSort } from "./sort";
import { appendXlsxNamedViewElement as add, xlsxNamedViewContentType, xlsxNamedViewNs, xlsxNamedViewRelationship, xlsxViewGuid } from "./xml";

/** @param sheetId - Current worksheet. @param views - Workbook definitions. @param tableSerials - Native table IDs after writing tables.
 * @param path - Part location. @returns Native XML with no session state. */
function writeDefinitions(sheetId: string, views: readonly WorkbookNamedSheetView[], tableSerials: ReadonlyMap<string, number>, path: string): Uint8Array {
  const document = parsePart(strToU8(`<xnsv:namedSheetViews xmlns:xnsv="${xlsxNamedViewNs}"/>`), path);
  const root = document.documentElement!;
  const owners = new Map<string | undefined, string>();
  for (const { id, name, filters } of views) {
    const view = add(root, "namedSheetView");
    view.setAttribute("id", xlsxViewGuid(id));
    view.setAttribute("name", name);
    for (const filter of filters) {
      const tableId = filter.tableId === undefined ? 0 : tableSerials.get(filter.tableId);
      if (tableId === undefined) throw new Error("命名视图的原生表不存在。");
      const ownerId = owners.get(filter.tableId) ?? xlsxViewGuid(uuidv4());
      owners.set(filter.tableId, ownerId);
      const scope = add(view, "nsvFilter");
      const styles: Element[] = [];
      const native = makeXlsxAutoFilter(document, { range: { ...filter.range, sheetId }, columns: filter.columns, hiddenRows: [] }, style => {
        styles.push(writeXlsxDifferential(document, style, document.createElementNS(xlsxNamedViewNs, "xnsv:dxf")));
        return 0;
      });
      scope.setAttribute("tableId", String(tableId));
      scope.setAttribute("filterId", ownerId);
      scope.setAttribute("ref", native.getAttribute("ref")!);
      let styleIndex = 0;
      for (const column of children(native, "filterColumn")) {
        const record = add(scope, "columnFilter");
        const index = column.getAttribute("colId")!;
        record.setAttribute("colId", index);
        const members = children(column);
        if (members[0]?.localName === "colorFilter") record.appendChild(styles[styleIndex++]!);
        const criteria = add(record, "filter");
        criteria.setAttribute("colId", index);
        for (const member of members) criteria.appendChild(member);
      }
      if (filter.sort) writeXlsxNamedViewSort(scope, { ...filter.range, sheetId }, filter.sort);
    }
  }
  return writePart(document);
}

/** @param source - Original workbook and owned view parts. @param parts - Output archive.
 * @param paths - Final worksheet package paths. @param snapshot - Committed state.
 * @param tableSerials - Workbook table identities mapped to native numeric IDs. */
export function writeWorkbookNamedViews(source: XlsxPackage, parts: Record<string, Uint8Array>, paths: ReadonlyMap<string, string>,
  snapshot: WorkbookSnapshot, tableSerials: ReadonlyMap<string, number>): void {
  const previous = new Map(source.baseline?.sheets.map(({ id, view }) => [id, view?.namedViews]));
  const changed = snapshot.sheets.filter(sheet => !sameWorkbookNamedViews(previous.get(sheet.id), sheet.view?.namedViews));
  const removed = [...(source.namedViewPaths ?? [])].filter(([id]) => !paths.has(id));
  if (!changed.length && !removed.length) return;

  const manifestPath = "[Content_Types].xml";
  const manifest = parsePart(parts[manifestPath], manifestPath);
  const types = rootOf(manifest, contentTypeNs, "Types");
  const overrides = new Map(children(types, "Override").map(node => [node.getAttribute("PartName"), node]));
  const reserved = new Set([...Object.keys(parts), ...Array.from(overrides.keys(), name => name?.slice(1) ?? "")].map(name => name.toLowerCase()));
  const directory = source.workbookPath.slice(0, source.workbookPath.lastIndexOf("/") + 1);
  let serial = 1;
  /** @param path - An exclusively owned definition part no longer referenced. */
  function remove(path: string): void {
    delete parts[path];
    const override = overrides.get("/" + path);
    if (override) types.removeChild(override);
  }
  for (const [, path] of removed) remove(path);
  for (const { id, view } of changed) {
    const sheetPath = paths.get(id)!;
    const relations = editPartRelationships(parts, sheetPath);
    const before = source.namedViewPaths?.get(id);
    const views = view?.namedViews;
    if (!views?.length) {
      if (!before) continue;
      const relation = [...relations.entries.values()].find(entry => entry.path === before && entry.type === xlsxNamedViewRelationship);
      if (!relation) throw new Error("命名视图关系缺失。");
      relations.remove(relation.id);
      relations.write();
      remove(before);
      continue;
    }
    let path = before;
    if (!path) {
      do { path = `${directory}namedSheetViews/namedSheetView${serial++}.xml`; }
      while (reserved.has(path.toLowerCase()));
      reserved.add(path.toLowerCase());
      relations.add(xlsxNamedViewRelationship, "/" + path.split("/").map(encodeURIComponent).join("/"));
      relations.write();
      const override = manifest.createElementNS(contentTypeNs, "Override");
      override.setAttribute("PartName", "/" + path);
      override.setAttribute("ContentType", xlsxNamedViewContentType);
      types.appendChild(override);
    }
    parts[path] = writeDefinitions(id, views, tableSerials, path);
  }
  parts[manifestPath] = writePart(manifest);
}
