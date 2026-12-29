import type { QuireClipboardCarriedContent, QuireClipboardResourcePasteContext, QuireClipboardResourcePasteContribution, QuireEditor } from "@quirekit/core";
import { Slice, type Transaction } from "@quirekit/pm";
import { mapSlice, withAttrs } from "../nodes";
import { mapAt } from "../path";
import { addStories, readRegistry, registryOf, withRecord } from "../place";
import type { WordResourceRecord, WordResourceTable } from "../types";
import { createWordResourceInstaller, type WordResourceInstaller } from "./install";
import { unpackResources } from "./transport";

/**
 * Lets pasted content name what the receiving document has: copies under new identities, or the document's own.
 * @param context - Pasted content, with the content of its stories after it, and what came with it.
 * @param table - Declared resources.
 * @returns The changed content and what to add, or null when nothing changes.
 */
export function pasteWordResources(
  { editor, slice: source, resources }: QuireClipboardResourcePasteContext, table: WordResourceTable
): QuireClipboardResourcePasteContribution | null {
  const installer = createWordResourceInstaller(editor.state.doc, unpackResources(resources), table);
  const lost = new Set<string>();
  const slice = mapSlice(source, node => {
    let attrs = node.attrs, left = false;
    for (const { resource, use } of table.uses.get(node.type.name) ?? []) {
      if (resource.copies === undefined || resource.kept === undefined) continue;
      let renamed: string | null = null;
      attrs = mapAt(attrs, use.at, id => {
        const identity = installer.identify(resource, id, node.attrs);
        if (identity !== id) renamed = identity;
        if (identity !== null || resource.missing === undefined || use.optional?.(node.attrs) === true) return identity ?? id;
        lost.add(`${resource.name}:${id}`);
        left ||= resource.missing === "node";
        return null;
      });
      if (renamed !== null) attrs = use.repeats?.(attrs, renamed) ?? attrs;
    }
    return left ? null : withAttrs(node, attrs);
  });
  if (slice === source && installer.records.length === 0) return null;
  return { slice, omitted: lost.size, apply: (tr, carried) => { install(tr, installer, carried, editor); } };
}

/**
 * @param tr - Paste transaction with the content in place.
 * @param installer - What to add.
 * @param carried - Text of the stories after every feature changed it.
 * @param editor - Receiving editor.
 */
function install(tr: Transaction, installer: WordResourceInstaller, carried: QuireClipboardCarriedContent, editor: QuireEditor): void {
  for (const { resource, id, record } of installer.records) {
    const place = registryOf(resource)!;
    const registry = withRecord(readRegistry(tr.doc, place), place, id, record);
    tr.setDocAttribute(place.attribute, resource.added?.(registry, record) as WordResourceRecord | undefined ?? registry);
  }
  addStories(tr, installer.stories.map(({ source, story, id }) => {
    // The text of a story follows the same paste rules as content pasted by itself.
    let text = new Slice(carried(source) ?? story.content, 0, 0);
    editor.view.someProp("transformPasted", transform => {
      text = (transform as (slice: Slice, view: unknown, plain: boolean) => Slice)(text, editor.view, false);
    });
    return story.type.create({ ...story.attrs, id, preservation: null }, text.content);
  }));
}
