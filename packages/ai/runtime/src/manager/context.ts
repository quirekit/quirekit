import type { QuireEditor } from "@quirekit/core";
import { describeItems } from "./view/items/selection";
import type { QuireAiSelectedItems, QuireAiBlockIdentity, QuireAiRegistry } from "./types";
import { renderQuireAiDocumentView } from "./view/render";
import type { QuireDocumentCaptureOptions } from "../document-sdk/types";
import { describeRequestSelection } from "../selection/context";

/** Blocks of the view included in request context. */
const contextBlockLimit = 80;

/**
 * Describes the document and the user's selection for a new request.
 *
 * The model can act on short documents and on the selection without reading
 * first; longer documents point to `document_read` for the rest.
 *
 * @param editor - Editor at request capture.
 * @param registry - Compiled facts.
 * @param identity - Block identity table.
 * @param items - Captured objects when the host operates inside a block.
 * @param options - Whether the current selection is attached to the prompt.
 * @returns Model-facing context text.
 */
export function describeQuireAiRequest(editor: QuireEditor, registry: QuireAiRegistry, identity: QuireAiBlockIdentity, options?: QuireDocumentCaptureOptions, items?:QuireAiSelectedItems): string {
  const view = renderQuireAiDocumentView(editor.state.doc, registry, identity, { limit: contextBlockLimit, stories: true });
  const more = view.next === undefined ? "" : `\n(first ${view.listed} of ${view.total} blocks; call document_read with from="${view.next}" for more)`;
  // Containers are listed before their children, so the last containing block is the innermost.
  const containing = (pos: number) => view.blocks.filter(block => block.pos < pos && pos < block.pos + block.size).at(-1)?.id;
  const selection = items ? describeItems(items,options) : describeRequestSelection(editor.state.pm.selection, containing,
    (from, to) => editor.state.doc.textBetween(from, to, "\n", "\uFFFC"), options);
  return `<document>\n${view.text}${more}\n</document>\n<selection>\n${selection}\n</selection>`;
}
