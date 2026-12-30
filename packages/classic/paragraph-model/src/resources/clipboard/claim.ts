import type { QuireClipboardResource } from "@quirekit/core";
import type { Schema, Slice } from "@quirekit/pm";
import { mapNodes, mapSlice, withAttrs, withMarkAttrs } from "../nodes";
import { mapAt } from "../path";
import type { WordResourceRecord, WordResourceTable, WordResourceUsage } from "../types";
import { claimKey, mapCopiedWordStories, packResource, recordKey, unpackResources } from "./transport";

/** Copied content with what came along. */
export interface CopiedWordContent {
  /** Content. */
  readonly slice: Slice;
  /** What came with it. */
  readonly resources: readonly QuireClipboardResource[];
}

/** Which copied records get which identity. */
export interface WordRecordClaim {
  /** Names of the resources. */
  readonly names: readonly string[];
  /** @param id - Copied identity. @returns The identity it has in the receiving document. */
  readonly identity: (id: string) => string;
}

/**
 * Decides beforehand under which identity copied records go into a document. The document takes them as they are, in place
 * of what it has there, so content that is put in again replaces its records instead of adding more.
 * @param copied - Copied content.
 * @param schema - Receiving schema.
 * @param table - Declared resources.
 * @param claim - Records and their identities.
 * @returns The content naming the new identities.
 */
export function claimWordRecords(copied: CopiedWordContent, schema: Schema, table: WordResourceTable, claim: WordRecordClaim): CopiedWordContent {
  const came = unpackResources(copied.resources);
  /** @param name - Resource name. @param id - Copied identity. @returns Its identity in the receiving document. */
  const identify = (name: string, id: string): string =>
    claim.names.includes(name) && came.has(recordKey(name, id)) ? claim.identity(id) : id;
  /** @param usages - Uses of a type. @param attrs - Its attributes. @returns The attributes naming the new identities. */
  const rename = (usages: readonly WordResourceUsage[] | undefined, attrs: WordResourceRecord): WordResourceRecord =>
    (usages ?? []).reduce((result, { resource, use }) => mapAt(result, use.at, id => identify(resource.name, id)), attrs);
  /** @param node - Node. @returns It with the new identities. */
  const change = (node: Parameters<Parameters<typeof mapNodes>[1]>[0]) =>
    withMarkAttrs(withAttrs(node, rename(table.uses.get(node.type.name), node.attrs)), mark => rename(table.marks.get(mark.type.name), mark.attrs));
  const names = new Map(table.resources.flatMap(({ name }) => [...came.keys()].filter(key => key.startsWith(recordKey(name, "")))
    .map(key => [key, { name, id: key.slice(recordKey(name, "").length) }] as const)));
  const resources = mapCopiedWordStories(copied.resources, schema, story => mapNodes(story.content, change)).flatMap(entry => {
    const own = came.get(entry.key) === entry ? names.get(entry.key) : undefined;
    if (own === undefined) return [entry];
    const resource = table.named(own.name), id = identify(own.name, own.id), key = resource.kept !== undefined && "attribute" in resource.kept ? resource.kept.key ?? "id" : "id";
    const held = (resource.holds ?? []).reduce<WordResourceRecord>(
      (record, hold) => "resource" in hold ? mapAt(record, hold.at, other => identify(hold.resource, other)) : record, entry.data as WordResourceRecord);
    if (!claim.names.includes(own.name)) return held === entry.data ? [entry] : [packResource(entry.key, held)];
    return [packResource(recordKey(own.name, id), { ...held, [key]: id }), packResource(claimKey(own.name, id), true)];
  });
  return { slice: mapSlice(copied.slice, change), resources };
}

/**
 * Changes copied records before they are pasted.
 * @param resources - Everything that came with the content.
 * @param name - Resource name.
 * @param change - Gives the record to use for a copied one.
 * @returns The entries.
 */
export function mapCopiedWordRecords(
  resources: readonly QuireClipboardResource[], name: string, change: (record: WordResourceRecord, id: string) => WordResourceRecord
): readonly QuireClipboardResource[] {
  const came = unpackResources(resources), prefix = recordKey(name, "");
  return resources.map(entry => {
    if (came.get(entry.key) !== entry || !entry.key.startsWith(prefix)) return entry;
    const record = change(entry.data as WordResourceRecord, entry.key.slice(prefix.length));
    return record === entry.data ? entry : packResource(entry.key, record);
  });
}

/** @param resources - Everything that came with the content. @param name - Resource name. @returns The records by copied identity. */
export function readCopiedWordRecords(resources: readonly QuireClipboardResource[], name: string): Readonly<Record<string, WordResourceRecord>> {
  const prefix = recordKey(name, "");
  return Object.fromEntries([...unpackResources(resources)].flatMap(([key, entry]) =>
    key.startsWith(prefix) && typeof entry.data === "object" && entry.data !== null ? [[key.slice(prefix.length), entry.data as WordResourceRecord]] : []));
}
