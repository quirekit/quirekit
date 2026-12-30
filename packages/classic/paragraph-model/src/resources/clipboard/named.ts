import type { Node as PMNode } from "@quirekit/pm";
import { readAt } from "../path";
import { referencesOf } from "../table";
import type { WordResourceTable } from "../types";
import type { InstalledWordRecord } from "./install";
import { recordKey } from "./transport";

/**
 * Leaves out what the pasted content does not name after all: words copied out of a paragraph take their own formatting
 * into another paragraph, not the style or the list of the one they came from.
 * @param doc - Document with the pasted content and its stories.
 * @param records - Records that came along.
 * @param table - Declared resources.
 * @returns The records to add; one with stories always, since those are in the document already.
 */
export function keepNamedRecords(doc: PMNode, records: readonly InstalledWordRecord[], table: WordResourceTable): readonly InstalledWordRecord[] {
  if (records.length === 0) return records;
  const rest = new Map(records.map(entry => [recordKey(entry.resource.name, entry.id), entry]));
  const kept = new Set<InstalledWordRecord>();
  /** @param name - Resource. @param id - Identity something names. */
  const keep = (name: string, id: string): void => {
    const key = recordKey(name, id), entry = rest.get(key);
    if (entry === undefined) return;
    rest.delete(key);
    kept.add(entry);
    for (const hold of entry.resource.holds ?? []) if ("resource" in hold) for (const held of readAt(entry.record, hold.at)) keep(hold.resource, held);
  };
  for (const { resource, id } of records) if (resource.holds?.some(hold => !("resource" in hold))) keep(resource.name, id);
  doc.descendants(node => {
    for (const { resource, id } of referencesOf(node, table)) keep(resource.name, id);
    return rest.size > 0;
  });
  return records.filter(entry => kept.has(entry));
}
