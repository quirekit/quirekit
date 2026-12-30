import type { QuireClipboardResource } from "@quirekit/core";
import type { Node as PMNode, Slice } from "@quirekit/pm";
import { readAt } from "../path";
import { findRecord, readRegistry, readStories, registryOf } from "../place";
import { referencesOf } from "../table";
import type { WordResource, WordResourceTable } from "../types";
import { labelKey, packResource, recordKey, storyKey } from "./transport";

/**
 * Brings along what copied content names. The clipboard looks into the stories by itself and asks again with their content.
 * @param slice - Copied content.
 * @param doc - Document it is copied from.
 * @param table - Declared resources.
 * @returns The records and stories, each once.
 */
export function copyWordResources(slice: Slice, doc: PMNode, table: WordResourceTable): readonly QuireClipboardResource[] {
  const entries = new Map<string, QuireClipboardResource>();
  let stories: ReturnType<typeof readStories> | undefined;
  /** @param id - Story to bring. */
  const bringStory = (id: string): void => {
    const story = (stories ??= readStories(doc)).get(id);
    if (story !== undefined && !entries.has(storyKey(id))) entries.set(storyKey(id), packResource(storyKey(id), story.node.toJSON()));
  };
  /** @param resource - Its declaration. @param id - Its identity. */
  const bringLabel = (resource: WordResource, id: string): void => {
    const place = registryOf(resource), record = place === undefined ? undefined : findRecord(readRegistry(doc, place), place, id);
    const label = record === undefined ? undefined : resource.label?.(record), key = labelKey(resource.name, id);
    if (label !== undefined && !entries.has(key)) entries.set(key, packResource(key, label));
  };
  /** @param resource - Its declaration. @param id - Its identity. */
  const bring = (resource: WordResource, id: string): void => {
    if (resource.copies === undefined || resource.kept === undefined) return;
    const place = registryOf(resource);
    if (place === undefined) { bringStory(id); return; }
    const key = recordKey(resource.name, id), record = entries.has(key) ? undefined : findRecord(readRegistry(doc, place), place, id);
    if (record === undefined) return;
    entries.set(key, packResource(key, record));
    for (const hold of resource.holds ?? []) for (const held of readAt(record, hold.at)) {
      if (!("resource" in hold)) bringStory(held);
      else if (hold.tie === "loose") bringLabel(table.named(hold.resource), held);
      else bring(table.named(hold.resource), held);
    }
  };
  const open = openNodes(slice);
  slice.content.descendants(node => {
    for (const { resource, id } of referencesOf(node, table)) {
      // A node the copy holds only part of, such as the section a copy within a paragraph starts in, only says where it
      // came from; the stories it names, such as headers, stay there.
      if (open.has(node) && registryOf(resource) === undefined) continue;
      bring(resource, id);
    }
  });
  return [...entries.values()];
}

/** @param slice - Copied content. @returns The nodes it is open through at its start and end; a leaf is always whole. */
function openNodes(slice: Slice): ReadonlySet<PMNode> {
  const open = new Set<PMNode>();
  for (let node = slice.content.firstChild, depth = 0; node !== null && !node.isLeaf && depth < slice.openStart; node = node.firstChild, depth += 1) open.add(node);
  for (let node = slice.content.lastChild, depth = 0; node !== null && !node.isLeaf && depth < slice.openEnd; node = node.lastChild, depth += 1) open.add(node);
  return open;
}
