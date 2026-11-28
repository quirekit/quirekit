import type { QuireClipboardHtmlContext } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { writeWordHtmlListDefinitions } from "./definitions";
import { collectWordHtmlCopiedItems } from "./items";
import { writeWordHtmlListStructure } from "./structure";

/**
 * Writes numbered paragraphs of copied HTML as lists other applications keep: nested `ol`/`ul` for HTML readers,
 * and Word's `mso-list` references with `@list` definitions for Word.
 *
 * @param context - Copied slice, detached HTML and serialized node DOM.
 * @param attrs - Source document attributes holding the numbering and style registries.
 */
export function rewriteWordHtmlLists(context: QuireClipboardHtmlContext, attrs: PMNode["attrs"]): void {
  const items = collectWordHtmlCopiedItems(context, attrs);
  if (items.length === 0) return;
  writeWordHtmlListStructure(items);
  const style = context.container.ownerDocument.createElement("style");
  style.textContent = writeWordHtmlListDefinitions([...new Set(items.map(item => item.list))]);
  context.container.prepend(style);
}
