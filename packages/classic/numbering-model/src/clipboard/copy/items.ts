import type { QuireClipboardHtmlContext } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { resolveWordNumberingRegistry, resolveWordParagraphNumbering } from "../../model";
import { resolveWordNumberingLevel, resolveWordNumberingMarkers } from "../../resolver";
import type { WordHtmlCopiedItem, WordHtmlCopiedList } from "../types";

/**
 * Finds the numbered paragraphs of a copied slice and the HTML written for them.
 *
 * Markers are numbered over the copied fragment alone, as Word does when it copies part of a list; each copied
 * numbering instance becomes one HTML list, and a paragraph restart inside the fragment starts another.
 *
 * @param context - Copied slice and serialized node DOM.
 * @param attrs - Source document attributes holding the numbering and style registries.
 * @returns Numbered items in document order.
 */
export function collectWordHtmlCopiedItems(context: QuireClipboardHtmlContext, attrs: PMNode["attrs"]): WordHtmlCopiedItem[] {
  const first = context.slice.content.firstChild;
  if (first === null) return [];
  // The fragment is numbered on its own: a detached document of the copied content with the source registries.
  const fragment = first.type.schema.topNodeType.create(attrs, context.slice.content);
  const markers = resolveWordNumberingMarkers(fragment);
  if (markers.size === 0) return [];
  const registry = resolveWordNumberingRegistry(attrs.wordNumberingRegistry);
  const numbered: { node: PMNode; position: number }[] = [];
  fragment.descendants((node, position) => {
    if (markers.has(position)) numbered.push({ node, position });
    return !node.isTextblock;
  });
  const lists = new Map<string, WordHtmlCopiedList>(), used = new Set<WordHtmlCopiedList>(), items: WordHtmlCopiedItem[] = [];
  let next = 0, count = 0;
  for (const { node, dom } of context.nodes) {
    // Serialization visits nodes in document order; a numbered node without DOM is skipped, not waited for.
    let at = next;
    while (at < numbered.length && numbered[at]!.node !== node) at += 1;
    if (at === numbered.length) continue;
    next = at + 1;
    const marker = markers.get(numbered[at]!.position)!;
    const resolved = resolveWordNumberingLevel(registry, marker.numId, marker.level);
    if (resolved === undefined || dom.nodeType !== 1) continue;
    const restart = resolveWordParagraphNumbering(node.attrs.wordNumbering)?.startOverride ?? null;
    let list = lists.get(marker.numId);
    if (list === undefined || (restart !== null && used.has(list))) {
      list = { name: `l${count++}`, levels: resolved.definition.levels, starts: new Map() };
      lists.set(marker.numId, list);
      // A list that counts on from another one is a list of its own in HTML and needs the number it goes on with.
      if (restart === null && marker.kind === "ordered" && marker.counter !== undefined
        && marker.counter !== resolved.level.start) list.starts.set(marker.level, marker.counter);
    }
    used.add(list);
    if (restart !== null && !list.starts.has(marker.level)) list.starts.set(marker.level, restart);
    items.push({ element: dom as HTMLElement, list, level: marker.level, kind: marker.kind, marker: marker.text, checked: marker.checked });
  }
  return items;
}
