import type { QuireDocumentCaptureOptions } from "../document-sdk/types";
import type { QuireDocumentToolSelection } from "../document-tools";

/**
 * Describes the request's selection independently of the first page of document blocks.
 * @param range - Ordered range at capture.
 * @param containing - Finds a known block id for a position, when available.
 * @param slice - Returns the document's selected plain text.
 * @param options - Initial context policy for this request.
 * @returns Model-visible selection context, including how to read omitted content.
 */
export function describeRequestSelection(range: QuireDocumentToolSelection, containing: (pos: number) => string | undefined,
  slice: (from: number, to: number) => string, options?: QuireDocumentCaptureOptions): string {
  const { from, to } = range;
  if (from !== to && options?.selection === "on-demand") {
    return "No selection quote is attached. Only if the user asks about their selected content, call document_read with selection:{}.";
  }
  const start = containing(from);
  if (from === to) return start ? `The cursor is in ${start}; nothing is selected.` : "The cursor is outside the listed blocks.";
  const end = containing(to);
  const location = start && end ? (start === end ? start : `${start} to ${end}`) : "text";
  const limit = Math.min(to, from + 2_000);
  const text = slice(from, limit);
  const clipped = limit !== to;
  const excerpt = clipped ? text.replace(/[\uD800-\uDBFF]$/u, "") : text;
  return `Selected ${location}: ${JSON.stringify(excerpt)}${clipped ? " (excerpt; read the full selection with document_read selection:{})" : ""}`;
}
