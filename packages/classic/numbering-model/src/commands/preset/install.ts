import type { CommandProps } from "@quirekit/core";
import {
  createWordNumberingInstance,
  resolveWordNumberingListId,
  resolveWordNumberingRegistry,
  resolveWordParagraphNumbering,
  splitWordNumberingInstance
} from "../../model";
import type { WordAbstractNumbering, WordNumberingRegistry } from "../../types";

/** A definition given to a list. */
export interface InstalledWordNumberingDefinition {
  /** Instance of the definition for paragraphs new to the list. */
  readonly numId: string;
  /** New instance by the one it replaces, one for each part of the list. */
  readonly numIds: ReadonlyMap<string, string>;
}

/**
 * Installs a copy-on-write definition together with every concrete paragraph reference.
 *
 * A fresh concrete identity gives paragraph-property revisions real before/after
 * endpoints. The old instance remains available to reject and export prior state.
 *
 * @param context - One atomic command transaction.
 * @param definition - Valid new abstract definition.
 * @param previousNumId - An instance of the list to migrate with all its parts, or omission for a new list.
 * @param countsWith - Definition whose counters the list goes on advancing.
 * @returns New concrete identities.
 */
export function installWordNumberingDefinition(
  context: CommandProps,
  definition: WordAbstractNumbering,
  previousNumId?: string,
  countsWith?: string
): InstalledWordNumberingDefinition {
  const { tr } = context;
  const before = resolveWordNumberingRegistry(tr.doc.attrs.wordNumberingRegistry);
  const created = createWordNumberingInstance({ ...before,
    abstractNums: { ...before.abstractNums, [definition.id]: definition }
  }, definition.id);
  const { numId } = created;
  let registry: WordNumberingRegistry = countsWith === undefined ? created.registry : {
    ...created.registry, nums: { ...created.registry.nums, [numId]: { ...created.registry.nums[numId]!, countsWith } }
  };
  const numIds = new Map<string, string>();
  if (previousNumId !== undefined) {
    const list = resolveWordNumberingListId(before, previousNumId);
    numIds.set(previousNumId, numId);
    tr.doc.descendants((node, position) => {
      if (!node.isTextblock) return true;
      const reference = resolveWordParagraphNumbering(node.attrs.wordNumbering);
      if (reference === null || resolveWordNumberingListId(before, reference.numId) !== list) return false;
      if (!numIds.has(reference.numId)) {
        const part = splitWordNumberingInstance(registry, numId);
        registry = part.registry;
        numIds.set(reference.numId, part.numId);
      }
      tr.setNodeMarkup(position, undefined, {
        ...node.attrs, wordNumbering: { ...reference, numId: numIds.get(reference.numId)! }
      });
      return false;
    });
  }
  tr.setDocAttribute("wordNumberingRegistry", registry);
  return { numId, numIds };
}
