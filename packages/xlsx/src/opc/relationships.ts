import { strToU8 } from "fflate";
import type { Document } from "@xmldom/xmldom";
import type { PackageRelationship } from "./types";
import { children, packageRelationshipNs, parsePart, relationshipNs, rootOf, writePart } from "./xml";

/** Standard role of native SpreadsheetML hyperlink targets. */
export const hyperlinkRelationship = relationshipNs + "/hyperlink";

/**
 * @param owner - Part owning the relationships, or the package root.
 * @returns OPC relationship part path.
 */
export function relationshipsPath(owner: string): string {
  const index = owner.lastIndexOf("/");
  return `${owner.slice(0, index + 1)}_rels/${owner.slice(index + 1)}.rels`;
}

/** @param path - OPC relationships part. @returns Its owning package part, or an empty path for the package root. */
export function relationshipOwnerPath(path: string): string | undefined {
  if (path === "_rels/.rels") return "";
  const match = /^(.*\/)?_rels\/([^/]+)\.rels$/u.exec(path);
  return match ? (match[1] ?? "") + match[2] : undefined;
}

/**
 * @param owner - Part containing the relationship.
 * @param target - URI relative to that part.
 * @returns Normalized path in the ZIP package.
 */
function resolveTarget(owner: string, target: string): string {
  const path = decodeURIComponent(target);
  if (!path || /[:?#\\]/u.test(path)) throw new Error(`不支持的 XLSX 关系路径 ${target}。`);
  const segments = path.startsWith("/") ? [] : owner.split("/").slice(0, -1);
  for (const part of path.split("/")) {
    if (part === "..") {
      if (segments.length === 0) throw new Error("XLSX 部件关系超出文件范围。");
      segments.pop();
    } else if (part !== "." && part !== "") segments.push(part);
  }
  return segments.join("/");
}

/**
 * @param document - OPC .rels part.
 * @param owner - Part the relationships are relative to.
 * @returns Relationship table by ID.
 */
export function readRelationships(document: Document, owner: string): Map<string, PackageRelationship> {
  const result = new Map<string, PackageRelationship>();
  for (const element of children(rootOf(document, packageRelationshipNs, "Relationships"), "Relationship")) {
    const id = element.getAttribute("Id");
    const type = element.getAttribute("Type");
    const target = element.getAttribute("Target");
    if (!id || !target || !type || result.has(id)) throw new Error("XLSX 包含无效的部件关系。");
    result.set(id, { id, type, path: element.getAttribute("TargetMode") === "External" ? null : resolveTarget(owner, target), element });
  }
  return result;
}

/**
 * @param table - Related parts by relationship ID.
 * @param type - Last segment of the required relationship type URI.
 * @returns Member whose declared type matches.
 */
export function relationshipOfType(table: ReadonlyMap<string, PackageRelationship>, type: string): PackageRelationship | undefined {
  return [...table.values()].find(relation => relation.type.endsWith(`/${type}`));
}

/** @param parts - Mutable staged package. @param owner - Originating native part.
 * @returns Targeted relationship editing while preserving other relationship nodes. */
export function editPartRelationships(parts: Record<string, Uint8Array>, owner: string) {
  const path = relationshipsPath(owner);
  const document = parsePart(parts[path] ?? strToU8('<Relationships xmlns="' + packageRelationshipNs + '"/>'), path);
  const root = rootOf(document, packageRelationshipNs, "Relationships");
  const entries = readRelationships(document, owner);
  let nextId = 1;
  return {
    entries,
    /** @param id - Relationship owned by the feature making the change. */
    remove(id: string): void {
      const relation = entries.get(id);
      if (relation) root.removeChild(relation.element);
      entries.delete(id);
    },
    /** @param type - Full relationship role. @param target - Native URI. @param external - Whether to use TargetMode External.
     * @returns A fresh ID local to the same owner. */
    add(type: string, target: string, external = false): string {
      while (entries.has("rId" + nextId)) nextId++;
      const id = "rId" + nextId++;
      const element = document.createElementNS(packageRelationshipNs, "Relationship");
      element.setAttribute("Id", id);
      element.setAttribute("Type", type);
      element.setAttribute("Target", target);
      if (external) element.setAttribute("TargetMode", "External");
      root.appendChild(element);
      entries.set(id, { id, type, path: external ? null : resolveTarget(owner, target), element });
      return id;
    },
    /** Writes the shared relationship part, or removes it once empty. */
    write(): void {
      if (children(root).length) parts[path] = writePart(document);
      else delete parts[path];
    }
  };
}
