import { shiftQuireDocumentNodeIdIndex } from "@quirekit/layout/identity";
import type { QuireChildSpanOrigin } from "@quirekit/layout/block-flow";

/**
 * Reads the current id of a child without placing it.
 *
 * @param origin - Child as its span holds it; its origin id ends in its origin index.
 * @returns The id the child has at its current index.
 */
export function readQuireChildSpanOriginId(origin: QuireChildSpanOrigin<{ readonly id: string }>): string {
  return shiftQuireDocumentNodeIdIndex(origin.item.id, origin.indexDelta);
}
