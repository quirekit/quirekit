import { collectQuireExtensionContributions, createQuireSubtreePredicate, type QuireAnyExtension } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { readAt } from "./path";
import type { WordResource, WordResourceReference, WordResourceTable, WordResourceUsage } from "./types";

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
  const uses = new Map<string, WordResourceUsage[]>(), marks = new Map<string, WordResourceUsage[]>();
  const declared = new Set(resources.map(({ name }) => name));
  for (const declaration of resources) {
    if (names.has(declaration.name)) throw new TypeError(`Word resource "${declaration.name}" is declared twice.`);
    const holds = declaration.holds?.filter(hold => !("resource" in hold) || declared.has(hold.resource));
    const resource = holds?.length === declaration.holds?.length ? declaration : { ...declaration, holds };
    names.set(resource.name, resource);
    for (const use of resource.usedBy) {
      for (const node of use.nodes) uses.set(node, [...uses.get(node) ?? [], { resource, use }]);
      for (const mark of use.marks ?? []) marks.set(mark, [...marks.get(mark) ?? [], { resource, use }]);
    }
  }
  const table: WordResourceTable = {
    resources: [...names.values()], uses, marks,
    named: (name) => {
      const resource = names.get(name);
      if (resource === undefined) throw new TypeError(`Word resource "${name}" is not declared.`);
      return resource;
    },
    // Nearly every paragraph names a style; counting those would send each check through the whole document.
    names: createQuireSubtreePredicate(node => referencesOf(node, table).some(({ resource }) => resource.copies !== "alike"))
  };
  return table;
}

/**
 * @param node - Any node.
 * @param table - Declared resources.
 * @returns The resources the node itself or its marks name.
 */
export function referencesOf(node: PMNode, table: WordResourceTable): readonly WordResourceReference[] {
  /** @param usages - Uses of a type. @param attrs - Its attributes. @returns What they name. */
  const read = (usages: readonly WordResourceUsage[] | undefined, attrs: PMNode["attrs"]): readonly WordResourceReference[] =>
    (usages ?? []).flatMap(({ resource, use }) => readAt(attrs, use.at).map(id => ({ resource, id })));
  const own = read(table.uses.get(node.type.name), node.attrs);
  return table.marks.size === 0 || node.marks.length === 0 ? own
    : [...own, ...node.marks.flatMap(mark => read(table.marks.get(mark.type.name), mark.attrs))];
}
