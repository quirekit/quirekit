import { v4 } from "uuid";
import type {
  CreateWordNumberingInstanceResult,
  WordNumberingInstance,
  WordNumberingRegistry
} from "../types";
import { resolveWordNumberingListId } from "./counting";
import { createDefaultWordNumberingRegistry } from "./defaults";
import { isWordNumberingRegistry } from "./validation";

/**
 * Resolves persisted registry data or supplies clean built-in definitions.
 *
 * @param value - Candidate document `wordNumberingRegistry` attr.
 * @returns Valid registry safe for commands and View projection.
 */
export function resolveWordNumberingRegistry(value: unknown): WordNumberingRegistry {
  return isWordNumberingRegistry(value)
    ? value
    : createDefaultWordNumberingRegistry();
}

/**
 * Adds one concrete list instance while preserving existing definitions. The
 * id is a uuid so lists created concurrently by collaborators never share one.
 *
 * @param registry - Current document numbering registry.
 * @param abstractNumId - Existing abstract definition to instantiate.
 * @returns Updated registry and allocated concrete id.
 */
export function createWordNumberingInstance(
  registry: WordNumberingRegistry,
  abstractNumId: string
): CreateWordNumberingInstanceResult {
  if (registry.abstractNums[abstractNumId] === undefined) {
    throw new Error(`Missing Word abstract numbering definition: ${abstractNumId}`);
  }
  return addInstance(registry, { abstractNumId });
}

/**
 * Adds an instance for the part of a list that starts numbering again. As in Word, the part has an instance of its own
 * and keeps the definition and the counters of the list.
 *
 * @param registry - Current document numbering registry.
 * @param numId - Instance the part leaves.
 * @returns Updated registry and the id of the part.
 */
export function splitWordNumberingInstance(registry: WordNumberingRegistry, numId: string): CreateWordNumberingInstanceResult {
  const source = registry.nums[numId];
  if (source === undefined) throw new Error(`Missing Word numbering instance: ${numId}`);
  return addInstance(registry, { ...source, splitFrom: resolveWordNumberingListId(registry, numId) });
}

/**
 * @param registry - Current document numbering registry.
 * @param instance - New instance without its id.
 * @returns Updated registry and the id given to the instance.
 */
function addInstance(registry: WordNumberingRegistry, instance: Omit<WordNumberingInstance, "id">): CreateWordNumberingInstanceResult {
  let numId = `quirekit-num-${v4()}`;
  while (registry.nums[numId] !== undefined) numId = `quirekit-num-${v4()}`;
  return { numId, registry: { ...registry, nums: { ...registry.nums, [numId]: { ...instance, id: numId } } } };
}
