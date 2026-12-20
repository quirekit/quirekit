import { readQuireMeasuredItemList } from "../item-list";
import type { QuireMeasuredContainer, QuireMeasuredContainerNote } from "../types";

/** Note definitions indexed per container, rebuilt only for a new container. */
const definitionCache = new WeakMap<QuireMeasuredContainer, ReadonlyMap<string, QuireMeasuredContainerNote>>();

/**
 * Indexes the container's note definitions by id.
 *
 * @param container - Measured container.
 * @returns Note definitions keyed by id.
 */
export function readQuireNoteDefinitions(container: QuireMeasuredContainer): ReadonlyMap<string, QuireMeasuredContainerNote> {
  const cached = definitionCache.get(container);
  if (cached !== undefined) return cached;
  const definitions = new Map<string, QuireMeasuredContainerNote>();
  const items = readQuireMeasuredItemList(container);
  for (let index = 0; index < items.length; index += 1) {
    for (const note of items.at(index)!.notes ?? []) definitions.set(note.id, note);
  }
  definitionCache.set(container, definitions);
  return definitions;
}

/**
 * Registers the note definitions of a container whose builder knows them.
 *
 * Without it the definitions are found by visiting every item on the first
 * note placement. A builder that attached the notes itself passes them in
 * item order, which is the order the visit would find them in.
 *
 * @param container - Measured container carrying the notes.
 * @param notes - Every note attached to its items, in item order.
 */
export function registerQuireMeasuredContainerNotes(
  container: QuireMeasuredContainer,
  notes: readonly QuireMeasuredContainerNote[]
): void {
  const definitions = new Map<string, QuireMeasuredContainerNote>();
  for (const note of notes) definitions.set(note.id, note);
  definitionCache.set(container, definitions);
}
