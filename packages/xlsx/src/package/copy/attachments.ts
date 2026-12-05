import type { Element } from "@xmldom/xmldom";
import { commentRoles, threadedCommentsNs } from "../../comments/xml";
import type { PackageRelationship } from "../../opc/types";
import { child, children, parsePart, relationshipNs, rootOf, spreadNs, writePart } from "../../opc/xml";
import type { createXlsxCopyParts } from "./parts";

/** @param source - Original native parts. @param workbook - Copy of the workbook part.
 * @param relationships - Original workbook relationships. @param graph - Retained worksheet graph.
 * @param name - Worksheet allowed to supply pivot source data. @returns Workbook relationship IDs needed by copied pivots. */
export function retainXlsxCopyPivots(source: Readonly<Record<string, Uint8Array>>, workbook: Element,
  relationships: ReadonlyMap<string, PackageRelationship>, graph: ReturnType<typeof createXlsxCopyParts>, name: string): string[] {
  const container = child(workbook, "pivotCaches");
  const caches = new Map((container ? children(container, "pivotCache") : []).map(node => [node.getAttribute("cacheId"), node]));
  const keep = new Set<Element>();
  const ids = new Set<string>();
  for (const path of graph.roles.get("pivotTable") ?? []) {
    const table = rootOf(parsePart(graph.parts[path], path), spreadNs, "pivotTableDefinition");
    const cache = caches.get(table.getAttribute("cacheId"));
    const id = cache?.getAttributeNS(relationshipNs, "id");
    const relation = id ? relationships.get(id) : undefined;
    if (!cache || !id || !relation?.path || relation.type !== relationshipNs + "/pivotCacheDefinition") {
      throw new Error("复制的数据透视表缺少可定位的源缓存。");
    }
    const definition = rootOf(parsePart(source[relation.path], relation.path), spreadNs, "pivotCacheDefinition");
    const cacheSource = child(definition, "cacheSource");
    const range = cacheSource && child(cacheSource, "worksheetSource");
    if (cacheSource?.getAttribute("type") !== "worksheet" || range?.getAttribute("sheet")?.toUpperCase() !== name.toUpperCase()
      || !range.getAttribute("ref") || range.getAttributeNS(relationshipNs, "id")) {
      throw new Error("此工作表的数据透视表使用了副本之外的数据源。");
    }
    keep.add(cache);
    ids.add(id);
    graph.add(relation.path, "pivotCacheDefinition");
  }
  if (container) {
    for (const node of children(container)) if (!keep.has(node)) container.removeChild(node);
    if (!keep.size) workbook.removeChild(container);
  }
  return [...ids];
}

/** @param source - Original parts. @param relationships - Workbook relationships. @param graph - Retained worksheet graph.
 * @returns The people relationship used by retained threaded comments, when needed. */
export function retainXlsxCopyPeople(source: Readonly<Record<string, Uint8Array>>, relationships: ReadonlyMap<string, PackageRelationship>,
  graph: ReturnType<typeof createXlsxCopyParts>): string | undefined {
  const threads = graph.roles.get("threadedComment");
  if (!threads?.length) return undefined;
  const relation = [...relationships.values()].find(item => item.type === commentRoles.people);
  if (!relation?.path) throw new Error("复制的单元格评论缺少人员部件。");
  const people = new Set<string>();
  for (const path of threads) {
    const document = parsePart(graph.parts[path], path);
    for (const element of Array.from(document.getElementsByTagNameNS(threadedCommentsNs, "*"))) {
      const id = element.getAttribute("personId");
      if (id) people.add(id.toUpperCase());
    }
  }
  const document = parsePart(source[relation.path], relation.path);
  const root = rootOf(document, threadedCommentsNs, "personList");
  for (const person of children(root)) {
    const id = person.getAttribute("id")?.toUpperCase();
    if (!id || !people.delete(id)) root.removeChild(person);
  }
  if (people.size) throw new Error("复制的评论作者无法在原生人员部件中定位。");
  graph.parts[relation.path] = writePart(document);
  return relation.id;
}
