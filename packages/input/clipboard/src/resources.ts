import type { QuireEditor, QuireMountedEditorView, QuireClipboardResource, QuireClipboardResourcePasteContribution } from "@quirekit/core";
import type { Slice } from "@quirekit/pm";
import { attachCarriedContent } from "./carried";
import type { QuireClipboardResourcePastePreparation } from "./types";

/**
 * Composes feature-owned resource importers without letting one owner swallow
 * another owner's payload.
 *
 * @param editor - Editor receiving the clipboard transfer.
 * @param slice - Parsed slice before the final external-HTML slice transform.
 * @param copied - Validated resources carried beside the slice.
 * @param view - Mounted view that owns clipboard prop lookup.
 * @param html - Optional sanitized external HTML from the rich-paste route.
 * @param transfer - Whether a program brings the content from another document instead of a person pasting it.
 * @returns Prepared slice and mutations, or null when no owner handled data.
 */
export function prepareQuireClipboardResourcePaste(
  editor: QuireEditor,
  slice: Slice,
  copied: readonly QuireClipboardResource[],
  view: QuireMountedEditorView,
  html?: string,
  transfer = false
): QuireClipboardResourcePastePreparation | null {
  let resources = copied;
  view.someProp("quireClipboardPastedResources", (change) => {
    resources = change(resources, view.state.schema);
    return false;
  });
  // What resources carry, such as a text box's text, is remapped with the pasted content in one pass.
  const attached = attachCarriedContent(slice, resources, view);
  const prepared = prepare(editor, attached?.slice ?? slice, resources, view, html, transfer);
  if (prepared === null || attached === null) return prepared;
  const parts = attached.split(prepared.slice);
  if (parts === null) return prepare(editor, slice, resources, view, html, transfer);
  return { slice: parts.slice, contributions: prepared.contributions, carried: parts.carried };
}

/**
 * Runs every owner's resource import over one slice.
 *
 * @param editor - Receiving editor.
 * @param slice - Content to remap.
 * @param resources - Resources of the paste.
 * @param view - Receiving view.
 * @param html - Optional external HTML.
 * @param transfer - Whether a program brings the content from another document.
 * @returns Remapped slice and contributions, or null when no owner handled data.
 */
function prepare(
  editor: QuireEditor,
  slice: Slice,
  resources: readonly QuireClipboardResource[],
  view: QuireMountedEditorView,
  html: string | undefined,
  transfer: boolean
): QuireClipboardResourcePastePreparation | null {
  let preparedSlice = slice;
  const contributions: QuireClipboardResourcePasteContribution[] = [];

  view.someProp("quireClipboardResourcePaste", (prepare) => {
    const contribution = prepare({
      editor,
      slice: preparedSlice,
      resources,
      ...(html === undefined ? {} : { html }),
      ...(transfer ? { transfer } : {})
    });
    if (contribution !== null) {
      preparedSlice = contribution.slice;
      contributions.push(contribution);
    }
    return false;
  });

  return contributions.length === 0
    ? null
    : { slice: preparedSlice, contributions };
}
