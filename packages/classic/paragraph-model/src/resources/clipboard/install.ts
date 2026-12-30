import type { QuireClipboardResource } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { v4 as uuidv4 } from "uuid";
import { mapAt, readAt } from "../path";
import { findRecord, readRegistry, readStories, registryOf, storyKindsOf } from "../place";
import type { WordResource, WordResourceHold, WordResourceRecord, WordResourceTable } from "../types";
import { findAlike, freeIdentity } from "./alike";
import { claimKey, labelKey, readCopiedStory, recordKey, storyKey, type CopiedWordResources } from "./transport";

/** A record a paste adds. */
export interface InstalledWordRecord {
  /** Its declaration. */
  readonly resource: WordResource;
  /** Its identity in the receiving document. */
  readonly id: string;
  /** The record. */
  readonly record: WordResourceRecord;
}

/** A story a paste adds. */
export interface InstalledWordStory {
  /** Clipboard entry, which gives its text after every feature changed it. */
  readonly source: QuireClipboardResource;
  /** Story as copied. */
  readonly story: PMNode;
  /** Its identity in the receiving document. */
  readonly id: string;
}

/** Decides for each copied resource what the receiving document uses. */
export interface WordResourceInstaller {
  /** @param resource - Declaration. @param id - Copied identity. @param attrs - Node naming it. @returns The identity to use, or null when it did not come. */
  readonly identify: (resource: WordResource, id: string, attrs: WordResourceRecord) => string | null;
  /** Records to add. */
  readonly records: readonly InstalledWordRecord[];
  /** Stories to add. */
  readonly stories: readonly InstalledWordStory[];
}

/**
 * @param doc - Receiving document.
 * @param copied - What came with the content.
 * @param table - Declared resources.
 * @returns An installer that gives every use of one copied resource the same answer.
 */
export function createWordResourceInstaller(doc: PMNode, copied: CopiedWordResources, table: WordResourceTable): WordResourceInstaller {
  const records: InstalledWordRecord[] = [], stories: InstalledWordStory[] = [];
  const answers = new Map<string, string | null>();
  /** Keys of the records this paste adds, under their identity in the receiving document. */
  const added = new Set<string>();
  /** Records of `alike` resources, whose identity is known before what they need is looked at. */
  const pending: (() => void)[] = [];
  /** @param id - Copied story. @param kinds - Kinds that fit. @returns The story, or null. */
  const storyOf = (id: string, kinds: readonly string[]): PMNode | null => {
    const story = readCopiedStory(copied.get(storyKey(id)), doc.type.schema);
    return story !== null && kinds.includes(String(story.attrs.kind)) ? story : null;
  };
  let present: ReturnType<typeof readStories> | undefined;
  /**
   * @param id - Copied story. @param kinds - Kinds that fit.
   * @param shared - Whether the document's own story of that identity is used when it is the same.
   * @returns Its new identity, or null when it did not come.
   */
  const addStory = (id: string, kinds: readonly string[], shared = false): string | null => {
    const story = storyOf(id, kinds);
    if (story === null) return null;
    if (shared && (present ??= readStories(doc)).get(id)?.node.eq(story) === true) return id;
    const fresh = `word-story-${uuidv4()}`;
    stories.push({ source: copied.get(storyKey(id))!, story, id: fresh });
    return fresh;
  };
  /** @param hold - What a copied record needs. @param held - Copied identity of that. @returns The identity for the record to name, or null for none. */
  const follow = (hold: WordResourceHold, held: string): string | null => {
    if (!("resource" in hold)) return addStory(held, hold.stories);
    const other = table.named(hold.resource);
    if (hold.tie === "loose" && !copied.has(recordKey(other.name, held))) {
      const label = copied.get(labelKey(other.name, held))?.data;
      return typeof label === "string" ? findAlike(doc, other, label, held) : held;
    }
    const identity = identify(other, held, {});
    return hold.tie === "pair" ? (identity !== null && added.has(recordKey(other.name, identity)) ? identity : null) : identity ?? held;
  };
  /** @param resource - Declaration. @param id - Copied identity. @param attrs - Node naming it. @returns The identity to use, or null when it did not come. */
  const add = (resource: WordResource, id: string, attrs: WordResourceRecord): string | null => {
    const place = registryOf(resource);
    if (place === undefined) return addStory(id, storyKindsOf(resource), resource.copies === "shared");
    const source = copied.get(recordKey(resource.name, id))?.data;
    if (typeof source !== "object" || source === null || resource.isRecord?.(source) === false) return null;
    const holds = resource.holds ?? [];
    /** @returns A new identity. */
    const renamed = (): string => (resource.sameAs === undefined ? null : identify(table.named(resource.sameAs), id, attrs)) ?? resource.fresh?.(attrs, id) ?? id;
    if (!holds.every(hold => "resource" in hold || readAt(source, hold.at).every(held => storyOf(held, hold.stories) !== null))) return null;
    /** @returns The record naming what the receiving document uses. */
    const followed = (): WordResourceRecord =>
      holds.reduce<WordResourceRecord>((result, hold) => mapAt(result, hold.at, held => follow(hold, held)), source as WordResourceRecord);
    /** @param own - New identity. @param record - Its record. @returns The identity. */
    const install = (own: string, record: WordResourceRecord): string => {
      records.push({ resource, id: own, record: (resource.renew?.(record, own) ?? { ...record, [place.key ?? "id"]: own }) as WordResourceRecord });
      return own;
    };
    if (resource.copies === "alike") {
      const alike = findAlike(doc, resource, resource.label!(source as WordResourceRecord), id);
      if (alike !== null) return alike;
      const own = freeIdentity(doc, resource, id, attrs, table);
      added.add(recordKey(resource.name, own));
      pending.push(() => { install(own, followed()); });
      return own;
    }
    if (copied.has(claimKey(resource.name, id))) {
      const record = followed(), present = findRecord(readRegistry(doc, place), place, id);
      return present !== undefined && same(present, record) ? id : install(id, record);
    }
    const own = resource.copies === "each" ? renamed() : null;
    // Records may need each other in a circle, so the answer is known before what they need is looked at.
    if (own !== null) answers.set(recordKey(resource.name, id), own);
    // What it needs comes first: a list is the document's own only when its definition is.
    const record = followed();
    const present = own !== null ? undefined : findRecord(readRegistry(doc, place), place, id);
    if (present !== undefined && same(present, record)) return id;
    return install(own ?? (resource.copies === "named" && present === undefined ? id : renamed()), record);
  };
  /** Like {@link WordResourceInstaller.identify}, with records left pending. @param resource - Declaration. @param id - Copied identity. @param attrs - Node naming it. @returns The identity. */
  const identify = (resource: WordResource, id: string, attrs: WordResourceRecord): string | null => {
    const key = recordKey(resource.name, id);
    if (!answers.has(key)) answers.set(key, add(resource, id, attrs));
    return answers.get(key)!;
  };
  return {
    identify: (resource, id, attrs) => {
      const identity = identify(resource, id, attrs);
      while (pending.length > 0) pending.shift()!();
      return identity;
    },
    records, stories
  };
}

/** @param left - JSON value. @param right - JSON value. @returns Whether both say the same; an absent field is an undefined one. */
function same(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) return false;
  return [...new Set([...Object.keys(left), ...Object.keys(right)])]
    .every(key => same((left as WordResourceRecord)[key], (right as WordResourceRecord)[key]));
}
