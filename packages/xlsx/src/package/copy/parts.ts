import type { PackageRelationship } from "../../opc/types";
import { editPartRelationships, hyperlinkRelationship, readRelationships, relationshipsPath } from "../../opc/relationships";
import { children, contentTypeNs, parsePart, rootOf, writePart } from "../../opc/xml";

const worksheetParts = new Set(["table", "drawing", "chart", "chartUserShapes", "chartStyle", "chartColorStyle", "themeOverride",
  "comments", "threadedComment", "vmlDrawing", "image", "printerSettings", "pivotTable", "pivotCacheDefinition", "pivotCacheRecords", "namedSheetView"]);

/** @param relationship - Original OPC relationship. @returns The native resource role. */
export function xlsxCopyRole(relationship: PackageRelationship): string {
  return relationship.type.slice(relationship.type.lastIndexOf("/") + 1);
}

/** @param parts - Original package. @param owner - Part path. @returns Relationships in declared order. */
export function xlsxCopyRelationships(parts: Readonly<Record<string, Uint8Array>>, owner: string): Map<string, PackageRelationship> {
  const path = relationshipsPath(owner);
  return Object.hasOwn(parts, path) ? readRelationships(parsePart(parts[path], path), owner) : new Map();
}

/** @param source - Original package. @param omitted - Workbook part and omitted worksheets.
 * @returns Detached package parts and a bounded traversal of worksheet-owned relationships. */
export function createXlsxCopyParts(source: Readonly<Record<string, Uint8Array>>, omitted: ReadonlySet<string>) {
  const parts: Record<string, Uint8Array> = Object.create(null);
  const roles = new Map<string, string[]>();

  /** @param path - Retained part. @param role - Verified purpose of the relationship to this part. */
  function add(path: string, role: string): void {
    if (Object.hasOwn(parts, path)) return;
    if (omitted.has(path) || !Object.hasOwn(source, path)) throw new Error(`复制的工作表引用了无法独立保存的部件 ${path}。`);
    parts[path] = source[path]!;
    const list = roles.get(role);
    if (list) list.push(path);
    else roles.set(role, [path]);

    const relations = xlsxCopyRelationships(source, path);
    if (!relations.size) return;
    parts[relationshipsPath(path)] = source[relationshipsPath(path)]!;
    for (const relation of relations.values()) {
      const next = xlsxCopyRole(relation);
      if (relation.path === null && relation.type === hyperlinkRelationship) continue;
      if (!relation.path || !worksheetParts.has(next)) throw new Error(`此工作表包含暂不能独立复制的 ${next} 部件。`);
      add(relation.path, next);
    }
  }

  return { parts, add, roles };
}

/** @param source - Original package. @param output - Parts retained in the copy.
 * @param owner - Package root or Workbook part. @param kept - Relationships belonging to the copied workbook. */
export function keepXlsxCopyRelationships(source: Readonly<Record<string, Uint8Array>>, output: Record<string, Uint8Array>,
  owner: string, kept: ReadonlySet<string>): void {
  const path = relationshipsPath(owner);
  output[path] = source[path]!;
  const copy = editPartRelationships(output, owner);
  for (const id of copy.entries.keys()) if (!kept.has(id)) copy.remove(id);
  copy.write();
}

/** @param source - Original package. @param output - Parts retained in the copy. @param workbookPath - Native Workbook part. */
export function writeXlsxCopyContentTypes(source: Readonly<Record<string, Uint8Array>>, output: Record<string, Uint8Array>, workbookPath: string): void {
  const path = "[Content_Types].xml";
  const document = parsePart(source[path], path);
  const types = rootOf(document, contentTypeNs, "Types");
  const extensions = new Set(Object.keys(output).map(part => part.slice(part.lastIndexOf(".") + 1).toLowerCase()));
  let workbookType: string | null = null;
  for (const entry of children(types)) {
    if (entry.localName === "Default") {
      const extension = entry.getAttribute("Extension")?.toLowerCase();
      if (extension && extensions.has(extension)) continue;
    } else if (entry.localName === "Override") {
      const part = decodeURIComponent(entry.getAttribute("PartName")?.replace(/^\//u, "") ?? "");
      if (part === workbookPath) workbookType = entry.getAttribute("ContentType");
      if (Object.hasOwn(output, part)) continue;
    }
    types.removeChild(entry);
  }
  if (workbookType !== "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml") {
    throw new Error("仅支持从标准 XLSX 创建工作表副本。");
  }
  output[path] = writePart(document);
}
