import type { QuireDocumentPreview } from "../../document-sdk/types";

/**
 * @param header - Shared introduction to the review.
 * @param source - Original properties and values.
 * @param proposed - Proposed details in their review order.
 * @param layout - Added lines describing the row and column changes.
 * @param total - Exact number of changes when every layout interval was sampled.
 * @returns The complete textual comparison and, for layout-only proposals, wrapping review entries.
 */
export function workbookApprovalText(header: string, source: readonly string[], proposed: readonly string[],
  layout: readonly string[], total: number | undefined): Pick<QuireDocumentPreview, "sourceText" | "candidateText" | "changes"> {
  // The panel replaces the entire diff when it gets a list. Never let a sample or a mixed proposal hide other edits.
  const complete = !source.length && layout.length > 0 && total === layout.length && proposed.length === layout.length
    && layout.every((line, index) => line === proposed[index]);
  return {
    sourceText: [header, ...source].join("\n"),
    candidateText: [header, ...proposed].join("\n"),
    ...(complete && { changes: layout.map(text => ({
      kind: "edited" as const, excerpt: text, text: [{ kind: "inserted" as const, text }], formats: []
    })) })
  };
}
