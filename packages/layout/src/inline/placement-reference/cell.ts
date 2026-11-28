import type { QuireInlineSourcePlacementDeclaration } from "../source-placement";

/**
 * Resolves the block footprint of a square float whose placement is determined
 * entirely by the cell width and the start of its paragraph.
 * @param placement - Neutral declaration from the drawing profile.
 * @param width - Cell content width, excluding borders and padding.
 * @returns Bottom clearance edge relative to the paragraph, or undefined for a nonlocal placement.
 */
export function resolveQuireCellSquareWrapEnd(placement: QuireInlineSourcePlacementDeclaration, width: number): number | undefined {
  const inline = placement.inlinePlacement, block = placement.blockPlacement, wrap = placement.flowExclusion;
  if (placement.layoutMode !== "anchored" || !placement.constrainToRegion || placement.constraintOwnerKind !== "table-cell"
    || placement.anchorMovement !== "move-with-text" || wrap.kind !== "rectangle"
    || inline.reference !== "column" || inline.kind !== "alignment"
    || !["start", "center", "end"].includes(inline.alignment) || placement.extent.inlineSize > width
    || block.reference !== "paragraph" || block.kind !== "offset" || block.offset < 0) return undefined;
  return block.offset + placement.extent.blockSize + wrap.clearance.blockEnd;
}
