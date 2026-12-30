import type { QuireClipboardResource } from "@quirekit/core";
import type { Fragment, Node as PMNode, Schema } from "@quirekit/pm";

/** Clipboard namespace of every declared resource. */
const namespace = "quirekit.word-resource";
/** Payload version. */
const version = 1;

/** What a copy brings along, by the keys below. */
export type CopiedWordResources = ReadonlyMap<string, QuireClipboardResource>;

/** @param id - Story identity. @returns Its key; one story store holds the stories of every feature. */
export function storyKey(id: string): string {
  return `story:${id}`;
}

/** @param name - Resource name. @param id - Identity. @returns The key of a record. */
export function recordKey(name: string, id: string): string {
  return `record:${name}:${id}`;
}

/** @param name - Resource name. @param id - Identity. @returns The key of what a record that did not come is called. */
export function labelKey(name: string, id: string): string {
  return `label:${name}:${id}`;
}

/** @param name - Resource name. @param id - Identity. @returns The key saying that a record goes in under this very identity. */
export function claimKey(name: string, id: string): string {
  return `claim:${name}:${id}`;
}

/** @param key - Key. @param data - Record, label or story. @returns The clipboard entry. */
export function packResource(key: string, data: unknown): QuireClipboardResource {
  return { namespace, version, key, data: JSON.parse(JSON.stringify(data)) as unknown };
}

/** @param resources - Everything on the clipboard. @returns The entries of this transport. */
export function unpackResources(resources: readonly QuireClipboardResource[]): CopiedWordResources {
  return new Map(resources.flatMap(entry => entry.namespace === namespace && entry.version === version ? [[entry.key, entry] as const] : []));
}

/** @param resource - Clipboard entry. @param schema - Receiving schema. @returns The story in it, or null when it is something else or unreadable. */
export function readCopiedStory(resource: QuireClipboardResource | undefined, schema: Schema): PMNode | null {
  if (resource?.namespace !== namespace || resource.version !== version || !resource.key.startsWith(storyKey(""))) return null;
  try {
    const story = schema.nodeFromJSON(resource.data);
    story.check();
    return story.type.name === "wordStory" ? story : null;
  } catch { return null; }
}

/** @param resources - Everything on the clipboard. @param id - Story as copied. @param schema - Receiving schema. @returns Its text, or null when it did not come. */
export function readCopiedWordStory(resources: readonly QuireClipboardResource[], id: string, schema: Schema): Fragment | null {
  return readCopiedStory(unpackResources(resources).get(storyKey(id)), schema)?.content ?? null;
}

/**
 * Changes the text of copied stories before they are pasted.
 * @param resources - Everything on the clipboard.
 * @param schema - Receiving schema.
 * @param change - Gives a story its text, or null to leave the story out.
 * @returns The entries.
 */
export function mapCopiedWordStories(
  resources: readonly QuireClipboardResource[], schema: Schema, change: (story: PMNode) => Fragment | null
): readonly QuireClipboardResource[] {
  return resources.flatMap(entry => {
    const story = readCopiedStory(entry, schema), text = story === null ? undefined : change(story);
    if (story === null || text === story.content) return [entry];
    return text ? [packResource(entry.key, story.copy(text).toJSON())] : [];
  });
}

/** @param resource - Clipboard entry. @param schema - Receiving schema. @returns The text a story entry carries, or null for other entries. */
export function readWordResourceContent(resource: QuireClipboardResource, schema: Schema): Fragment | null {
  return readCopiedStory(resource, schema)?.content ?? null;
}
