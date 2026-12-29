import type { WordNumberingRegistry } from "../types";
import {
  defaultWordBulletAbstractNumId,
  defaultWordOrderedAbstractNumId,
  defaultWordTaskAbstractNumId
} from "./defaults";

/** Definitions every list created in the editor starts from. */
const builtInDefinitionIds: ReadonlySet<string> = new Set([
  defaultWordOrderedAbstractNumId, defaultWordBulletAbstractNumId, defaultWordTaskAbstractNumId
]);

/**
 * Finds the definition whose counters an instance shares with other instances, as Word counts them.
 *
 * Lists created in the editor all use the built-in definitions but are separate lists, so they share nothing.
 *
 * @param registry - Document numbering registry.
 * @param numId - Concrete numbering instance id.
 * @returns Shared definition id, or undefined when the instance counts alone.
 */
export function resolveWordNumberingSharedDefinitionId(
  registry: WordNumberingRegistry,
  numId: string
): string | undefined {
  const instance = registry.nums[numId];
  const id = instance?.countsWith ?? instance?.abstractNumId;
  return id === undefined || builtInDefinitionIds.has(id) ? undefined : id;
}

/**
 * Finds the list an instance belongs to: a list whose numbering starts again in the middle has one instance for each part.
 *
 * @param registry - Document numbering registry.
 * @param numId - Concrete numbering instance id.
 * @returns Id shared by every part of the list.
 */
export function resolveWordNumberingListId(registry: WordNumberingRegistry, numId: string): string {
  return registry.nums[numId]?.splitFrom ?? numId;
}

/**
 * Identifies the counters an instance advances; instances with the same key continue each other's numbers.
 *
 * @param registry - Document numbering registry.
 * @param numId - Concrete numbering instance id.
 * @returns Counter key unique among the document's instances and definitions.
 */
export function resolveWordNumberingCounterKey(registry: WordNumberingRegistry, numId: string): string {
  const shared = resolveWordNumberingSharedDefinitionId(registry, numId);
  return shared === undefined ? `instance:${resolveWordNumberingListId(registry, numId)}` : `definition:${shared}`;
}
