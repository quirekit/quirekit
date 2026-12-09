import type { QuireInlineSourceCapabilitySidecar } from "../source-capability/types";

/**
 * Measures how far below its paragraph's top the text-wrapping objects that move with the paragraph reach.
 *
 * Only objects offset from the paragraph count: their position follows the paragraph wherever pagination
 * puts it, so a column must hold this much below the paragraph's first line to keep both together.
 *
 * @param capabilities - Source capabilities of one paragraph.
 * @returns Reach in layout pixels from the paragraph top, or 0 when no such object exists.
 */
export function resolveQuireAnchoredObjectReach(capabilities: readonly QuireInlineSourceCapabilitySidecar[] | undefined): number {
  let reach = 0;
  for (const capability of capabilities ?? []) {
    if (capability.status !== "resolved") continue;
    const { layoutMode, anchorMovement, blockPlacement, flowExclusion, extent } = capability.placement;
    if (layoutMode !== "anchored" || anchorMovement !== "move-with-text" || flowExclusion.kind === "none"
      || blockPlacement.kind !== "offset" || blockPlacement.reference !== "paragraph") continue;
    reach = Math.max(reach, blockPlacement.offset + extent.blockSize + flowExclusion.clearance.blockEnd);
  }
  return reach;
}
