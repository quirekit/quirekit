import type { QuireRetainedLayerContribution, QuireRetainedLayoutSnapshot } from "@quirekit/view-engine";

/**
 * Reads the laid-out placement references of the occurrence that painted one drawing.
 * @param snapshot - Snapshot that produced the contribution.
 * @param owner - Exact retained owner of the drawing contribution.
 * @returns Reference rectangles, with the anchor character as `character`, or undefined.
 */
export function readDrawingPlacementReferences(
  snapshot: Pick<QuireRetainedLayoutSnapshot, "placementAnchors">,
  owner: QuireRetainedLayerContribution["owner"]
) {
  const references = snapshot.placementAnchors?.find(placement => placement.sourceAnchorId === owner.source.sourceId
    && (placement.occurrence.kind === "single" || placement.occurrence.visualInstanceId === owner.region.visualInstanceId))?.placementReferences;
  return references && { ...references, character: references.anchor };
}
