import type { QuireRect } from "@quirekit/renderer";
import type { QuireInlineSourcePlacementDeclaration } from "../source-placement";
import type { QuireInlinePlacementSource, QuireInlinePlacementGap } from "./types";
import { createGap, isValidRect } from "./errors";

/**
 * Applies an explicitly requested containing-region constraint.
 *
 * @param anchor - Source occurrence carrying capability and owner geometry.
 * @param declaration - Placement declaration being constrained.
 * @param rect - Unconstrained requested object rectangle.
 * @returns Constrained rectangle or a typed gap.
 */
export function constrainPlacement(
  anchor: QuireInlinePlacementSource,
  declaration: QuireInlineSourcePlacementDeclaration,
  rect: QuireRect
): QuireRect | QuireInlinePlacementGap {
  if (!declaration.constrainToRegion) {
    return rect;
  }
  if (
    declaration.constraintOwnerKind !== undefined
    && anchor.ownerRegionKind !== declaration.constraintOwnerKind
  ) {
    return rect;
  }

  const containingRegion = anchor.placementReferences.containingRegion;
  if (!isValidRect(containingRegion)) {
    return createGap(
      anchor,
      "missing-containing-region",
      declaration.objectId,
      `Object "${declaration.objectId}" requires an exact containing-region rectangle.`
    );
  }
  // Cell sizes can be differences of distant page coordinates. Compare at the
  // precision of those coordinates while preserving the authored object extent.
  const toleranceX = 4 * Number.EPSILON * (Math.abs(containingRegion.x) + containingRegion.width + 1);
  const toleranceY = 4 * Number.EPSILON * (Math.abs(containingRegion.y) + containingRegion.height + 1);
  if (rect.width - containingRegion.width > toleranceX || rect.height - containingRegion.height > toleranceY) {
    return createGap(
      anchor,
      "extent-exceeds-containing-region",
      declaration.objectId,
      `Object "${declaration.objectId}" exceeds its declared containing region.`
    );
  }

  return {
    ...rect,
    x: clamp(rect.x, containingRegion.x, containingRegion.x + containingRegion.width - rect.width),
    y: clamp(rect.y, containingRegion.y, containingRegion.y + containingRegion.height - rect.height)
  };
}

/**
 * Clamps one number into a closed range.
 *
 * @param value - Candidate number.
 * @param minimum - Inclusive lower bound.
 * @param maximum - Inclusive upper bound.
 * @returns Clamped number.
 */
function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(value, maximum));
}
