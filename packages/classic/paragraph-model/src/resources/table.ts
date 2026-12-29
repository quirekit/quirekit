import { collectQuireExtensionContributions, createQuireSubtreePredicate, type QuireAnyExtension } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { readAt } from "./path";
import type { WordResource, WordResourceReference, WordResourceTable, WordResourceUse } from "./types";

/** Tables by the extension list they were read from. */
const tables = new WeakMap<readonly QuireAnyExtension[], WordResourceTable>();

/**
 * @param extensions - Resolved extensions of an editor.
 * @returns The resources they declare.
 */
export function readWordResourceTable(extensions: readonly QuireAnyExtension[]): WordResourceTable {
  let table = tables.get(extensions);
  if (table === undefined) {
    table = createWordResourceTable(collectQuireExtensionContributions<WordResource>(extensions, "addWordResources")
      .map(entry => entry.contribution));
    tables.set(extensions, table);
  }
  return table;
}

/**
 * @param resources - Declared resources.
 * @returns Them arranged by the nodes that name them.
 */
export function createWordResourceTable(resources: readonly WordResource[]): WordResourceTable {
  const names = new Map<string, WordResource>();
  const uses = new Map<string, { resource: WordResource; use: WordResourceUse }[]>();
  for (const resource of resources) {
    if (names.has(resource.name)) throw new TypeError(`Word resource "${resource.name}" is declared twice.`);
    names.set(resource.name, resource);
    for (const use of resource.usedBy) for (const node of use.nodes) uses.set(node, [...uses.get(node) ?? [], { resource, use }]);
  }
  const table: WordResourceTable = {
    resources, uses,
    named: (name) => {
      const resource = names.get(name);
      if (resource === undefined) throw new TypeError(`Word resource "${name}" is not declared.`);
      return resource;
    },
    names: createQuireSubtreePredicate(node => referencesOf(node, table).length > 0)
  };
  return table;
}

/**
 * @param node - Any node.
 * @param table - Declared resources.
 * @returns The resources the node itself names.
 */
export function referencesOf(node: PMNode, table: WordResourceTable): readonly WordResourceReference[] {
  return (table.uses.get(node.type.name) ?? []).flatMap(({ resource, use }) => readAt(node.attrs, use.at).map(id => ({ resource, id })));
}
