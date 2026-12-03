import type { WorkbookSnapshot } from "@quirekit/workbook";
import { editPartRelationships } from "../opc/relationships";
import { child, children, contentTypeNs, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../opc/xml";
import type { XlsxPackage } from "../package/types";
import type { XlsxSourceTable } from "./types";

/** @param source - Original, verified OPC tables. @param parts - Staged archive before worksheet copies are made.
 * @param snapshot - Complete table catalog, when provided by the workbook. */
export function removeXlsxStructuredTables(source: XlsxPackage, parts: Record<string, Uint8Array>, snapshot: WorkbookSnapshot): void {
  if (snapshot.structuredTables === undefined || !source.baseline?.structuredTables?.length) return;
  const active = new Set(snapshot.structuredTables.map(table => table.id));
  const removed = new Set(source.baseline.structuredTables.filter(table => !active.has(table.id)).map(table => table.id));
  const tables = (source.sourceTables ?? []).filter(record => record.layout.id && removed.has(record.layout.id));
  if (!tables.length) return;
  const byOwner = new Map<string, XlsxSourceTable[]>();
  for (const table of tables) {
    const entries = byOwner.get(table.owner) ?? [];
    entries.push(table);
    byOwner.set(table.owner, entries);
  }

  // The relationship IDs belong to the original worksheet. Preserve all other children in its table container.
  for (const [owner, records] of byOwner) {
    const document = parsePart(parts[owner], owner);
    const worksheet = rootOf(document, spreadNs, "worksheet");
    const container = child(worksheet, "tableParts");
    if (!container) throw new Error("待转换的原生表缺少所属工作表声明。");
    const relations = editPartRelationships(parts, owner);
    const links = new Map([...relations.entries.values()].filter(entry => entry.path && entry.type === relationshipNs + "/table")
      .map(entry => [entry.path!, entry.id]));
    const nodes = new Map(children(container, "tablePart").map(entry => [entry.getAttributeNS(relationshipNs, "id"), entry]));
    for (const record of records) {
      const id = links.get(record.path), node = id && nodes.get(id);
      if (!id || !node) throw new Error("待转换的原生表缺少所属工作表关系。");
      container.removeChild(node);
      relations.remove(id);
    }
    const count = children(container, "tablePart").length;
    if (count) container.setAttribute("count", String(count));
    else worksheet.removeChild(container);
    relations.write();
    parts[owner] = writePart(document);
  }

  // Remove only the overrides and files for the verified, exclusive parts.
  const path = "[Content_Types].xml";
  const document = parsePart(parts[path], path);
  const types = rootOf(document, contentTypeNs, "Types");
  const removedParts = new Set(tables.map(table => "/" + table.path));
  for (const entry of children(types, "Override")) {
    if (removedParts.has(entry.getAttribute("PartName") ?? "")) types.removeChild(entry);
  }
  for (const table of tables) delete parts[table.path];
  parts[path] = writePart(document);
}
