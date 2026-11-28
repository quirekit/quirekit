import type { QuireAiSourceRange } from "@quirekit/ai-contract";
import { renderQuireAiSourceView } from "./view/render";
import type { QuireAiSourceSnapshot } from "./view/types";
import type { QuireDocumentCaptureOptions } from "../document-sdk/types";
import { describeRequestSelection } from "../selection/context";

/** Blocks of the view included in request context. */
const contextBlockLimit = 80;

/**
 * Describes the document and the user's selection for a new request, so short documents and
 * requests about the selection need no read first.
 * @param snapshot - Snapshot at request capture.
 * @param selection - Main selection.
 * @param options - Whether the current selection is attached to the prompt.
 * @returns Model-facing context text.
 */
export function describeQuireAiSourceRequest(snapshot: QuireAiSourceSnapshot, selection: QuireAiSourceRange, options?: QuireDocumentCaptureOptions): string {
  const view = renderQuireAiSourceView(snapshot, { limit: contextBlockLimit });
  const more = view.next === undefined ? "" : `\n(first ${view.listed} of ${view.total} blocks; call document_read with from="${view.next}" for more)`;
  // Parents come before children, so the last block holding a position is the innermost.
  const containing = (pos: number) => snapshot.blocks.filter(block => block.from <= pos && pos <= block.to).at(-1)?.id;
  const described = describeRequestSelection(selection, containing, (from, to) => snapshot.text.slice(from, to), options);
  return `<document>\n${view.text}${more}\n</document>\n<selection>\n${described}\n</selection>`;
}
