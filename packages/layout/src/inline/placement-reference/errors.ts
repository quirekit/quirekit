import type { QuireRect } from "@quirekit/renderer";
import type { QuireInlinePlacementSource, QuireInlinePlacementGap, QuireInlineVisualPlacementCompileResult } from "./types";

/**
 * Creates a one-gap compile result.
 *
 * @param anchor - Source occurrence that failed.
 * @param code - Stable failure code.
 * @param objectId - Stable object identity.
 * @param message - Human-readable diagnostic.
 * @param reference - Optional failing reference name.
 * @returns Gap compile result.
 */
export function gap(
  anchor: QuireInlinePlacementSource,
  code: QuireInlinePlacementGap["code"],
  objectId: string,
  message: string,
  reference?: string
): QuireInlineVisualPlacementCompileResult {
  return {
    status: "gap",
    gaps: [createGap(anchor, code, objectId, message, reference)]
  };
}

/**
 * Creates one typed placement gap.
 *
 * @param anchor - Source occurrence that failed.
 * @param code - Stable failure code.
 * @param objectId - Stable object identity.
 * @param message - Human-readable diagnostic.
 * @param reference - Optional failing reference name.
 * @returns Typed placement gap.
 */
export function createGap(
  anchor: QuireInlinePlacementSource,
  code: QuireInlinePlacementGap["code"],
  objectId: string,
  message: string,
  reference?: string
): QuireInlinePlacementGap {
  return {
    code,
    sourceAnchorId: anchor.sourceAnchorId,
    objectId,
    ...(reference === undefined ? {} : { reference }),
    message
  };
}

/**
 * Checks whether a rectangle is finite and non-negative.
 *
 * @param rect - Candidate layout rectangle.
 * @returns Whether the rectangle can serve as placement authority.
 */
export function isValidRect(rect: QuireRect | undefined): rect is QuireRect {
  return rect !== undefined
    && Number.isFinite(rect.x)
    && Number.isFinite(rect.y)
    && Number.isFinite(rect.width)
    && Number.isFinite(rect.height)
    && rect.width >= 0
    && rect.height >= 0;
}
