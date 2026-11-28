import { Type } from "typebox";
import type { QuireDocumentToolSelection } from "../document-tools";

/** Request-local selection read shared by the structured and Markdown document tools. */
export const selectionReadParameter = Type.Optional(Type.Object({
  offset: Type.Optional(Type.Integer({ minimum: 0, description: "Continuation offset returned by a previous selection read." }))
}, { additionalProperties: false, description: "Read the exact selection captured for this request. Pass {} for its first page. Use this when the user asks about selected content." }));

/**
 * Reads one bounded page from the mapped request target without falling back to a later selection.
 * @param range - Request coordinates, or null when an edit invalidated the target.
 * @param offset - Continuation in the editor's coordinate units.
 * @param slice - Engine-specific plain-text projection.
 * @returns Literal selected text and the offset for the next page, when present.
 */
export function readSelectionPage(range: QuireDocumentToolSelection | null | undefined, offset: number, slice: (from: number, to: number) => string) {
  if (!range || range.from === range.to) {
    const summary = range === null ? "The captured selection changed. Ask the user to select the passage again." : "Nothing was selected for this request.";
    return { value: { text: "" }, summary };
  }
  const start = range.from + offset;
  if (start >= range.to) return { value: { text: "" }, summary: "The offset is past the captured selection." };
  let end = Math.min(range.to, start + 12_000);
  let text = slice(start, end);
  if (end < range.to && /[\uD800-\uDBFF]$/u.test(text)) { end--; text = text.slice(0, -1); }
  if (end === range.to) return { value: { text }, summary: JSON.stringify(text) };
  const nextOffset = end - range.from;
  return { value: { text, nextOffset }, summary: `${JSON.stringify(text)}\n(continue with selection:{offset:${nextOffset}})` };
}
