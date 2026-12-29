import { ReplaceStep, type Node as PMNode, type Step, type Transaction } from "@quirekit/pm";
import type { WordRegistryPlace, WordResource, WordResourceRecord } from "./types";

/** Node holding every story, at the end of the document. */
const storeName = "wordStoryStore";

/** One story and its position. */
export interface PlacedWordStory {
  /** Story node. */
  readonly node: PMNode;
  /** Position before it. */
  readonly position: number;
}

/** @param resource - Declared resource. @returns Its registry, or undefined when it is a story or only an identity. */
export function registryOf(resource: WordResource): WordRegistryPlace | undefined {
  return resource.kept !== undefined && "attribute" in resource.kept ? resource.kept : undefined;
}

/** @param resource - Declared resource kept as a story. @returns The kinds of its stories. */
export function storyKindsOf(resource: WordResource): readonly string[] {
  return resource.kept !== undefined && "stories" in resource.kept ? resource.kept.stories : [];
}

/** @param doc - Document. @returns The story store and its position, if there is one. */
function findStore(doc: PMNode): PlacedWordStory | undefined {
  let found: PlacedWordStory | undefined;
  doc.forEach((node, position) => { if (node.type.name === storeName) found = { node, position }; });
  return found;
}

/** @param doc - Document. @returns Its stories by identity. */
export function readStories(doc: PMNode): ReadonlyMap<string, PlacedWordStory> {
  const stories = new Map<string, PlacedWordStory>();
  const store = findStore(doc);
  store?.node.forEach((node, offset) => { stories.set(String(node.attrs.id), { node, position: store.position + 1 + offset }); });
  return stories;
}

/** @param tr - Transaction. @param stories - Stories to add at the end of the store, which is made when missing. */
export function addStories(tr: Transaction, stories: readonly PMNode[]): void {
  if (stories.length === 0) return;
  const store = findStore(tr.doc);
  if (store !== undefined) tr.insert(store.position + store.node.nodeSize - 1, stories);
  else tr.insert(tr.doc.content.size, tr.doc.type.schema.nodes[storeName]!.create(null, stories));
}

/**
 * @param tr - Transaction.
 * @param id - Story to delete; the store goes with the last one.
 * @param kinds - Kinds it may be of; one of another kind stays.
 * @returns The deleted story, if there was one.
 */
export function deleteStory(tr: Transaction, id: string, kinds: readonly string[]): PMNode | undefined {
  const stories = readStories(tr.doc), story = stories.get(id);
  if (story === undefined || !kinds.includes(String(story.node.attrs.kind))) return undefined;
  const whole = stories.size === 1 ? findStore(tr.doc)! : story;
  tr.delete(whole.position, whole.position + whole.node.nodeSize);
  return story.node;
}

/** @param doc - Document. @param place - Registry. @returns Its registry. */
export function readRegistry(doc: PMNode, place: WordRegistryPlace): WordResourceRecord {
  return place.read(doc.attrs[place.attribute]) as WordResourceRecord;
}

/** @param registry - Registry. @param place - Where it is. @returns Its records with their identities. */
export function recordsOf(registry: WordResourceRecord, place: WordRegistryPlace): readonly (readonly [string, WordResourceRecord])[] {
  const records = registry[place.field] ?? {};
  return place.key === undefined ? Object.entries(records as Readonly<Record<string, WordResourceRecord>>)
    : (records as readonly WordResourceRecord[]).map(record => [String(record[place.key!]), record] as const);
}

/** @param registry - Registry. @param place - Where it is. @param id - Identity. @returns The record, if there is one. */
export function findRecord(registry: WordResourceRecord, place: WordRegistryPlace, id: string): WordResourceRecord | undefined {
  return recordsOf(registry, place).find(([key]) => key === id)?.[1];
}

/** @param registry - Registry. @param place - Where it is. @param id - New identity. @param record - Its record. @returns The registry with it. */
export function withRecord(registry: WordResourceRecord, place: WordRegistryPlace, id: string, record: WordResourceRecord): WordResourceRecord {
  const records = registry[place.field];
  return { ...registry, [place.field]: place.key === undefined ? { ...records as object, [id]: record } : [...records as readonly unknown[], record] };
}

/**
 * An emptied registry stays: to collaboration, writing null removes the whole table, along with a record someone else adds
 * at the same time.
 * @param registry - Registry.
 * @param place - Where it is.
 * @param id - Record to leave out.
 * @returns The registry without it.
 */
export function withoutRecord(registry: WordResourceRecord, place: WordRegistryPlace, id: string): WordResourceRecord {
  const rest = recordsOf(registry, place).filter(([key]) => key !== id);
  return { ...registry, [place.field]: place.key === undefined ? Object.fromEntries(rest) : rest.map(([, record]) => record) };
}

/** @param step - Step. @param doc - Document before it. @returns Whether it only adds or only removes whole stories, which nothing shows until a node names them. */
export function isWholeWordStories(step: Step, doc: PMNode): boolean {
  if (!(step instanceof ReplaceStep) || (step.from < step.to && step.slice.size > 0)) return false;
  const slice = step.from === step.to ? step.slice : doc.slice(step.from, step.to);
  return slice.openStart === 0 && slice.openEnd === 0 && slice.content.content.every(({ type }) => type.name === "wordStory" || type.name === "wordStoryStore");
}
