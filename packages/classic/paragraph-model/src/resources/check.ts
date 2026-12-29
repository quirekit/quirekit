import { visitQuireMatchingDescendants } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { readAt } from "./path";
import { findRecord, readRegistry, readStories, registryOf, storyKindsOf } from "./place";
import type { WordResource, WordResourceTable } from "./types";

/** One thing wrong with the resources of a document. */
export interface WordResourceProblem {
  /** Resource name. */
  readonly resource: string;
  /** Identity. */
  readonly id: string;
  /** `missing` when there is no content under the identity, `repeated` when two nodes name what only one may. */
  readonly problem: "missing" | "repeated";
}

/**
 * @param doc - Document.
 * @param table - Declared resources.
 * @param only - Resources to look at; absent, all.
 * @returns What is wrong, in document order.
 */
export function checkWordResources(
  doc: PMNode, table: WordResourceTable, only: (resource: WordResource) => boolean = () => true
): readonly WordResourceProblem[] {
  const problems: WordResourceProblem[] = [];
  const exists = createLookup(doc, table);
  const seen = new Set<string>();
  visitQuireMatchingDescendants(doc, table.names, node => {
    for (const { resource, use } of table.uses.get(node.type.name) ?? []) {
      if (!only(resource)) continue;
      for (const id of readAt(node.attrs, use.at)) {
        const key = `${resource.name}:${id}`;
        if (use.single && seen.has(key)) problems.push({ resource: resource.name, id, problem: "repeated" });
        else if (resource.required && !seen.has(key) && !exists(resource, id)) problems.push({ resource: resource.name, id, problem: "missing" });
        seen.add(key);
      }
    }
  });
  return problems;
}

/** @param doc - Document. @param table - Declared resources. @returns Whether a resource is there with everything it needs. */
function createLookup(doc: PMNode, table: WordResourceTable): (resource: WordResource, id: string) => boolean {
  const stories = readStories(doc);
  /** @param id - Story identity. @param kinds - Kinds that fit. @returns Whether there is one. */
  const hasStory = (id: string, kinds: readonly string[]): boolean => kinds.includes(String(stories.get(id)?.node.attrs.kind));
  /** @param resource - Declaration. @param id - Identity. @returns Whether it is there. */
  const exists = (resource: WordResource, id: string): boolean => {
    if (resource.kept === undefined) return true;
    const place = registryOf(resource);
    if (place === undefined) return hasStory(id, storyKindsOf(resource));
    const record = findRecord(readRegistry(doc, place), place, id);
    return record !== undefined && (resource.holds ?? []).every(hold => readAt(record, hold.at)
      .every(held => "resource" in hold ? exists(table.named(hold.resource), held) : hasStory(held, hold.stories)));
  };
  return exists;
}

/**
 * @param before - Problems of the document before a change.
 * @param after - Problems after it.
 * @returns Whether the change brought one.
 */
export function bringsWordResourceProblem(before: readonly WordResourceProblem[], after: readonly WordResourceProblem[]): boolean {
  const left = before.map(describe);
  return after.some(problem => {
    const index = left.indexOf(describe(problem));
    if (index >= 0) left.splice(index, 1);
    return index < 0;
  });
}

/** @param problem - Problem. @returns It as text that starts with the resource name. */
export function describe(problem: WordResourceProblem): string {
  return `${problem.resource}:${problem.id}:${problem.problem}`;
}
