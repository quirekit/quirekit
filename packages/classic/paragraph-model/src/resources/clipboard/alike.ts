import type { Node as PMNode } from "@quirekit/pm";
import { v4 as uuidv4 } from "uuid";
import { findRecord, readRegistry, recordsOf, registryOf } from "../place";
import type { WordResource, WordResourceRecord, WordResourceTable } from "../types";

/**
 * Finds the resource a document already has under a name.
 * @param doc - Receiving document.
 * @param resource - Declaration of an `alike` resource.
 * @param label - Name.
 * @param id - Copied identity, preferred when several have the name.
 * @returns Its identity, or null when there is none.
 */
export function findAlike(doc: PMNode, resource: WordResource, label: string, id: string): string | null {
  const place = registryOf(resource)!;
  const found = recordsOf(readRegistry(doc, place), place).filter(([, record]) => resource.label!(record) === label).map(([own]) => own);
  return found.includes(id) ? id : found[0] ?? null;
}

/**
 * @param doc - Receiving document.
 * @param resource - Declaration of the resource to add.
 * @param id - Copied identity.
 * @param attrs - Attributes naming it.
 * @param table - Declared resources.
 * @returns The identity to add it under, the copied one when nothing in the document has it.
 */
export function freeIdentity(doc: PMNode, resource: WordResource, id: string, attrs: WordResourceRecord, table: WordResourceTable): string {
  const taken = [resource, ...resource.idsWith === undefined ? [] : [table.named(resource.idsWith)]].some(other => {
    const place = registryOf(other)!;
    return findRecord(readRegistry(doc, place), place, id) !== undefined;
  });
  return taken ? resource.fresh?.(attrs, id) ?? `${resource.name}-${uuidv4()}` : id;
}
