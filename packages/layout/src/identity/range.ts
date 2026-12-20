import type { QuireDocumentRange } from "@quirekit/renderer";

/**
 * Shifts a document range by a constant delta.
 *
 * @param range - Source document range.
 * @param delta - Position delta to apply.
 * @returns Shifted document range.
 */
export function translateQuireDocumentRange(
  range: QuireDocumentRange,
  delta: number
): QuireDocumentRange {
  return { from: range.from + delta, to: range.to + delta };
}
