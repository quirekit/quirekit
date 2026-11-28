import type { QuireEditor, QuireMountedEditorView, QuireClipboardResource, QuireClipboardResourcePasteContribution } from "@quirekit/core";
import type { Slice } from "@quirekit/pm";
import type { QuireClipboardResourcePastePreparation } from "./types";

/**
 * Composes feature-owned resource importers without letting one owner swallow
 * another owner's payload.
 *
 * @param editor - Editor receiving the clipboard transfer.
 * @param slice - Parsed slice before the final external-HTML slice transform.
 * @param resources - Validated resources carried beside the slice.
 * @param view - Mounted view that owns clipboard prop lookup.
 * @param html - Optional sanitized external HTML from the rich-paste route.
 * @returns Prepared slice and mutations, or null when no owner handled data.
 */
export function prepareQuireClipboardResourcePaste(
  editor: QuireEditor,
  slice: Slice,
  resources: readonly QuireClipboardResource[],
  view: QuireMountedEditorView,
  html?: string
): QuireClipboardResourcePastePreparation | null {
  let preparedSlice = slice;
  const contributions: QuireClipboardResourcePasteContribution[] = [];

  view.someProp("quireClipboardResourcePaste", (prepare) => {
    const contribution = prepare({
      editor,
      slice: preparedSlice,
      resources,
      ...(html === undefined ? {} : { html })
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
