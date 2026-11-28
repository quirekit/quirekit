import type { QuireRect } from "@quirekit/renderer";
import type { QuireInlineSourceInlineReference, QuireInlineSourceBlockReference } from "../source-placement";
import type { ResolveAxisInput, QuireInlinePlacementGap, QuireInlinePlacementReferenceSet } from "./types";

/**
 * Resolves one placement axis from offset or alignment intent.
 *
 * @param input - Axis, reference geometry, extent, and placement declaration.
 * @returns Numeric origin, or a typed unsupported-alignment gap.
 */
export function resolveAxisOrigin(input: ResolveAxisInput): number | QuireInlinePlacementGap {
  const start = input.axis === "inline"
    ? input.referenceRect.x
    : input.referenceRect.y;
  const size = input.axis === "inline"
    ? input.referenceRect.width
    : input.referenceRect.height;

  if (input.placement.kind === "offset") {
    return start + input.placement.offset;
  }

  const alignment = input.placement.alignment;
  if (alignment === "start") {
    return start;
  }
  if (alignment === "center") {
    return start + (size - input.extent) / 2;
  }
  if (alignment === "end") {
    return start + size - input.extent;
  }

  return {
    code: "unsupported-logical-alignment",
    sourceAnchorId: input.anchor.sourceAnchorId,
    objectId: input.objectId,
    reference: alignment,
    message: `Logical alignment "${alignment}" requires page-side and writing-direction authority.`
  };
}

/**
 * Reads an inline-axis reference without substituting another authority.
 *
 * @param references - Explicit reference set carried by the occurrence.
 * @param reference - Requested inline reference name.
 * @returns Exact rectangle, or undefined when unavailable.
 */
export function readInlineReference(
  references: QuireInlinePlacementReferenceSet,
  reference: QuireInlineSourceInlineReference
): QuireRect | undefined {
  return reference === "anchor" ? references.anchor : references[reference];
}

/**
 * Reads a block-axis reference without substituting another authority.
 *
 * @param references - Explicit reference set carried by the occurrence.
 * @param reference - Requested block reference name.
 * @returns Exact rectangle, or undefined when unavailable.
 */
export function readBlockReference(
  references: QuireInlinePlacementReferenceSet,
  reference: QuireInlineSourceBlockReference
): QuireRect | undefined {
  return references[reference];
}
