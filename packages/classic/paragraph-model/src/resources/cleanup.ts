import { visitQuireMatchingDescendants } from "@quirekit/core";
import { AttrStep, PluginKey, type Node as PMNode, type Transaction } from "@quirekit/pm";
import { readAt } from "./path";
import { deleteStory, findRecord, readRegistry, registryOf, storyKindsOf, withoutRecord } from "./place";
import { referencesOf } from "./table";
import type { WordResourceReference, WordResourceTable } from "./types";

/** Key of the resource plugin and of the mark on the transactions that remove what nothing names any more. */
export const wordResourcesKey = new PluginKey("wordResources");

/** @param tr - Transaction. @returns Whether it only removes resources that lost their last use in the edit before it. */
export function isWordResourceCleanup(tr: Transaction): boolean {
  return tr.getMeta(wordResourcesKey) === "cleanup";
}

/**
 * Puts right what some changes left of nodes sharing a resource, then removes the resources whose last use went, and what
 * these held in turn. One that had no use before stays.
 * @param tr - Transaction to add the removal to.
 * @param changes - Changes to look at; may be the transaction itself.
 * @param table - Declared resources.
 * @returns Whether anything was changed or removed.
 */
export function removeUnusedWordResources(tr: Transaction, changes: readonly Transaction[], table: WordResourceTable): boolean {
  const steps = tr.steps.length;
  mendUses(tr, changes, table);
  let dropped = changes.flatMap(change => droppedBy(change, table));
  while (dropped.length > 0) {
    const used = namedIn(tr.doc, table);
    const unused = dropped.filter(({ resource, id }) => !used.has(`${resource.name}:${id}`));
    dropped = [];
    for (const reference of unused) {
      for (const story of removeResource(tr, reference)) {
        story?.descendants(node => { dropped.push(...removable(node, table)); });
      }
    }
  }
  return tr.steps.length > steps;
}

/** @param tr - Transaction to add to. @param changes - Changes to look at. @param table - Declared resources. */
function mendUses(tr: Transaction, changes: readonly Transaction[], table: WordResourceTable): void {
  const before = changes.find(change => change.docChanged)?.docs[0];
  if (before === undefined) return;
  for (const { mend, usedBy } of table.resources) {
    if (mend === undefined) continue;
    const nodes = new Set(usedBy.flatMap(use => use.nodes));
    if (changes.some(change => touches(change, nodes))) mend(tr, before);
  }
}

/** @param change - Change. @param nodes - Node names. @returns Whether it deleted, added or changed such a node. */
function touches(change: Transaction, nodes: ReadonlySet<string>): boolean {
  return change.steps.some((step, index) => {
    const doc = change.docs[index]!;
    if (step instanceof AttrStep) return nodes.has(doc.nodeAt(step.pos)?.type.name ?? "");
    const after = change.docs[index + 1] ?? change.doc;
    let found = false;
    step.getMap().forEach((from, to, start, end) => { found ||= holds(doc, from, to, nodes) || holds(after, start, end, nodes); });
    return found;
  });
}

/** @param doc - Document. @param from - Start. @param to - End. @param nodes - Node names. @returns Whether such a node starts in the range. */
function holds(doc: PMNode, from: number, to: number, nodes: ReadonlySet<string>): boolean {
  let found = false;
  if (to > from) doc.nodesBetween(from, to, (node, position) => { found ||= position >= from && nodes.has(node.type.name); return !found; });
  return found;
}

/** @param node - Node. @param table - Declared resources. @returns The resources it names that go with their last use. */
function removable(node: PMNode, table: WordResourceTable): readonly WordResourceReference[] {
  return referencesOf(node, table).filter(({ resource }) => resource.removed);
}

/** @param change - Change. @param table - Declared resources. @returns What the nodes it deleted or changed named. */
function droppedBy(change: Transaction, table: WordResourceTable): readonly WordResourceReference[] {
  const dropped: WordResourceReference[] = [];
  change.steps.forEach((step, index) => {
    const doc = change.docs[index]!;
    if (step instanceof AttrStep) { const node = doc.nodeAt(step.pos); if (node !== null) dropped.push(...removable(node, table)); }
    step.getMap().forEach((from, to) => {
      // Nodes around the range stay, and with them what they name.
      if (to > from) doc.nodesBetween(from, to, (node, position) => { if (position >= from) dropped.push(...removable(node, table)); });
    });
  });
  return dropped;
}

/** @param doc - Document. @param table - Declared resources. @returns Everything still named, as `name:identity`. */
function namedIn(doc: PMNode, table: WordResourceTable): ReadonlySet<string> {
  const names = new Set<string>();
  visitQuireMatchingDescendants(doc, table.names, node => {
    for (const { resource, id } of referencesOf(node, table)) names.add(`${resource.name}:${id}`);
  });
  return names;
}

/** @param tr - Transaction. @param reference - Resource to remove. @returns The stories that went, undefined for a record; empty when there was nothing. */
function removeResource(tr: Transaction, { resource, id }: WordResourceReference): readonly (PMNode | undefined)[] {
  const place = registryOf(resource);
  if (place === undefined) {
    const story = deleteStory(tr, id, storyKindsOf(resource));
    return story === undefined ? [] : [story];
  }
  const registry = readRegistry(tr.doc, place), record = findRecord(registry, place, id);
  if (record === undefined) return [];
  tr.setDocAttribute(place.attribute, withoutRecord(registry, place, id));
  return [undefined, ...(resource.holds ?? []).flatMap(hold => "resource" in hold ? [] : readAt(record, hold.at).map(story => deleteStory(tr, story, hold.stories)))];
}
