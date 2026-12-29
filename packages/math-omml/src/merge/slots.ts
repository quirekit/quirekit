import { childrenOf, tagOf } from "../decode/nodes";
import type { DecodeScope } from "../tokens/types";
import type { OmmlElement } from "../types";

/** One content slot of a structure. */
export interface StructureSlot {
  /** Slot element such as `m:e`. */
  readonly slot: OmmlElement;
  /** How its text is read. */
  readonly scope: DecodeScope;
}

/**
 * Reports whether a child is a property container of its structure.
 * @param node - Child element.
 * @returns Whether it holds properties.
 */
export function isProperties(node: OmmlElement): boolean {
  return /Pr$/u.test(tagOf(node) ?? "");
}

/**
 * Names how the text of a slot is read.
 * @param structure - Structure tag.
 * @param slot - Slot tag.
 * @returns Decoding switches.
 */
export function slotScope(structure: string, slot: string): DecodeScope {
  return structure === "m:eqArr" ? { alignment: true } : slot === "m:fName" ? { name: true } : {};
}

/**
 * Lists the content slots of a structure, looking into matrix rows.
 * @param node - Structure element.
 * @returns Slots in document order.
 */
export function structureSlots(node: OmmlElement): readonly StructureSlot[] {
  const tag = tagOf(node)!;
  return childrenOf(node).filter((item): item is OmmlElement => tagOf(item) !== undefined && !isProperties(item as OmmlElement))
    .flatMap(item => tagOf(item) === "m:mr" ? structureSlots(item) : [{ slot: item, scope: slotScope(tag, tagOf(item)!) }]);
}
