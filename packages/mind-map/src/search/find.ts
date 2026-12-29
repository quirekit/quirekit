import type { MindMapDocument, MindMapNode } from "../model/types";
import { findMindMapText } from "./text";
import type { MindMapSearchField, MindMapSearchMatch, MindMapSearchQuery, MindMapSearchResult } from "./types";

/** Every field in reading order within one owner. */
export const mindMapSearchFields: readonly MindMapSearchField[] = Object.freeze(["text", "labels", "note", "link", "relation", "group"]);

/** One searchable value and where it lives. */
export interface MindMapSearchValue {
  /** Field holding the value. */ readonly field: MindMapSearchField;
  /** Topic or annotation identity. */ readonly owner: string;
  /** Label position, for labels only. */ readonly label?: number;
  /** Literal value. */ readonly text: string;
}

/** @param node - Subtree root. @param id - Wanted topic. @returns The topic, searched in preorder. */
function findTopic(node: MindMapNode, id: string): MindMapNode | undefined {
  if (node.id === id) return node;
  for (const child of node.children) { const found = findTopic(child, id); if (found) return found; }
  return undefined;
}

/**
 * Lists every searchable value of the map, or of one branch, in reading order.
 * @param document - Admitted map. @param branch - Optional topic limiting the values to its branch.
 * @returns Values in reading order; an unknown branch has none.
 */
export function mindMapSearchValues(document: MindMapDocument, branch?: string): readonly MindMapSearchValue[] {
  const trees = [document.root, ...(document.floatingTopics ?? []).map(topic => topic.root)];
  const start = branch === undefined ? undefined : trees.map(tree => findTopic(tree, branch)).find(Boolean);
  if (branch !== undefined && !start) return [];
  const values: MindMapSearchValue[] = [], inside = new Set<string>();
  /** @param node - Topic visited in preorder. */
  function visit(node: MindMapNode): void {
    inside.add(node.id);
    const owner = node.id, details = node.details;
    values.push({ field: "text", owner, text: node.text });
    details?.labels?.forEach((text, label) => values.push({ field: "labels", owner, label, text }));
    if (details?.note !== undefined) values.push({ field: "note", owner, text: details.note });
    if (details?.link !== undefined) values.push({ field: "link", owner, text: details.link });
    node.children.forEach(visit);
  }
  (start ? [start] : trees).forEach(visit);
  for (const annotation of document.annotations ?? []) {
    const topics = annotation.kind === "relation" ? [annotation.from, annotation.to] : annotation.topicIds;
    if (start && !topics.some(id => inside.has(id))) continue;
    values.push({ field: annotation.kind === "relation" ? "relation" : "group", owner: annotation.id, text: annotation.text });
  }
  return values;
}

/**
 * Finds a literal query across a map.
 * @param document - Admitted map. @param query - Query, options, fields and optional branch.
 * @returns Matches of the searched fields and the number found in each other field.
 */
export function findMindMapMatches(document: MindMapDocument, query: MindMapSearchQuery): MindMapSearchResult {
  const fields = new Set(query.fields ?? ["text"]), matches: MindMapSearchMatch[] = [];
  const elsewhere: Partial<Record<MindMapSearchField, number>> = {};
  if (!query.text) return { matches, elsewhere };
  for (const value of mindMapSearchValues(document, query.branch)) {
    const ranges = findMindMapText(value.text, query);
    if (!ranges.length) continue;
    if (!fields.has(value.field)) { elsewhere[value.field] = (elsewhere[value.field] ?? 0) + ranges.length; continue; }
    for (const range of ranges) matches.push({ field: value.field, owner: value.owner, ...(value.label === undefined ? {} : { label: value.label }), ...range });
  }
  return { matches, elsewhere };
}
