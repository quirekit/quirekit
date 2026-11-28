import type { QuireRect } from "@quirekit/renderer";
import { translateQuireInlineExclusionGeometry } from "@quirekit/layout/inline";
import type { QuireBlockFlowExclusion, QuireBlockLayoutInput } from "../block-types";
import { createQuireBlockFlowSlotSignature, resolveQuireBlockFlowRowSlots } from "./slots";

/** One accepted exclusion translated into the current sibling-flow scope. */
export interface QuireActiveBlockFlowExclusion extends QuireBlockFlowExclusion {
  /** Clearance-expanded rectangle in the sibling container's local coordinates, clipped to its page band. */
  readonly rect: QuireRect;
  /** Unclipped rectangle top, which pins the object's own placement. */
  readonly placementY?: number | undefined;
}

/**
 * Projects exclusions owned by one textblock into sibling-flow coordinates.
 *
 * @param exclusions - Textblock-local accepted exclusions.
 * @param blockY - Current textblock origin inside the sibling flow.
 * @returns Active exclusions clipped to the page band of their occurrence, when pagination supplied one.
 */
export function createOwnedActiveExclusions(
  exclusions: readonly QuireBlockFlowExclusion[],
  blockY: number
): readonly QuireActiveBlockFlowExclusion[] {
  return exclusions.flatMap((exclusion) => {
    const y = exclusion.rect.y + blockY, band = exclusion.pageBand;
    // A page band keeps the exclusion off the preceding and following pages.
    const start = band === undefined ? y : Math.max(y, y + band.start);
    const end = Math.min(y + exclusion.rect.height, band === undefined ? Infinity : y + band.end);

    return end <= start ? [] : [{
      ...exclusion,
      rect: { ...exclusion.rect, y: start, height: end - start },
      ...(start === y ? {} : { placementY: y }),
      geometry: translateQuireInlineExclusionGeometry(exclusion.geometry, 0, blockY)
    }];
  });
}

/**
 * Reshapes one input when active exclusions remove space from any of its rows.
 *
 * @param input - Current source block input.
 * @param activeExclusions - Accepted exclusions in sibling-flow coordinates.
 * @param blockY - Current textblock origin inside the sibling flow.
 * @param width - Shared inline extent of the flow scope.
 * @returns Original input or a reflowed clone with an exact cache signature.
 */
export function reflowInputAgainstActiveExclusions(
  input: QuireBlockLayoutInput,
  activeExclusions: readonly QuireActiveBlockFlowExclusion[],
  blockY: number,
  width: number
): QuireBlockLayoutInput {
  const reflow = input.textFlowReflow;
  if (reflow === undefined || activeExclusions.length === 0) {
    return input;
  }

  const localExclusions = activeExclusions.flatMap((exclusion) => {
    const rect = { ...exclusion.rect, y: exclusion.rect.y - blockY };
    return rect.y + rect.height <= 0 ? [] : [{
      ...exclusion,
      rect,
      geometry: translateQuireInlineExclusionGeometry(exclusion.geometry, 0, -blockY)
    }];
  });
  if (localExclusions.length === 0) {
    return input;
  }

  const lastRow = Math.max(0, ...localExclusions.map((exclusion) =>
    Math.ceil((exclusion.rect.y + exclusion.rect.height) / reflow.lineHeight) - 1));
  const lineSlots = Array.from({ length: lastRow + 1 }, (_, rowIndex) =>
    resolveQuireBlockFlowRowSlots(width, reflow.lineHeight, rowIndex, localExclusions));
  if (!hasConstrainedFlowSlot(lineSlots, width)) {
    return input;
  }

  const slotSignature = createQuireBlockFlowSlotSignature(lineSlots);
  const result = reflow.reflow(lineSlots, slotSignature, { from: input.range.from, id: input.id });

  return {
    ...input,
    textFragments: result.textFragments,
    localFlowExclusions: result.localFlowExclusions,
    layoutSignature: `${input.layoutSignature ?? input.id}\u0000flow-scope:${slotSignature}`
  };
}

/**
 * Reports whether any row differs from the ordinary full-width slot.
 *
 * @param lineSlots - Materialized physical slots.
 * @param width - Full flow-scope inline extent.
 * @returns Whether reflow can change fragment placement.
 */
function hasConstrainedFlowSlot(
  lineSlots: readonly (readonly { readonly x: number; readonly width: number }[])[],
  width: number
): boolean {
  return lineSlots.some((slots) =>
    slots.length !== 1 || slots[0]?.x !== 0 || slots[0]?.width !== width
  );
}

/**
 * Measures the block extent used by the canonical neutral flow pass.
 *
 * @param input - Exact or estimated block input.
 * @returns Non-negative local block extent.
 */
export function resolveBlockInputExtent(input: QuireBlockLayoutInput): number {
  const textExtent = input.textFragments?.reduce(
    (extent, fragment) => Math.max(extent, fragment.rect.y + fragment.lineHeight),
    0
  ) ?? 0;

  return Math.max(0, input.minHeight ?? 0, textExtent);
}
