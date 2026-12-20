import { dependsOnQuireSpacingNeighbours, type QuireBlockSpacingContext } from "@quirekit/layout/block-flow";
import type { QuireParagraphFormatting } from "../../../document-profile/types";

/**
 * Builds the spacing context a neighbour-dependent paragraph carries on its block input.
 *
 * @param formatting - Effective paragraph formatting.
 * @param before - The paragraph's own spacing before, in CSS pixels.
 * @param after - The paragraph's own spacing after, in CSS pixels.
 * @returns `spacingContext` for a neighbour-dependent paragraph, or nothing.
 */
export function withQuireSpacingContext(
  formatting: QuireParagraphFormatting,
  before: number,
  after: number
): { readonly spacingContext?: QuireBlockSpacingContext } {
  const context = formatting.spacingContext;
  return context !== undefined && dependsOnQuireSpacingNeighbours(context) ? { spacingContext: { ...context, before, after } } : {};
}

