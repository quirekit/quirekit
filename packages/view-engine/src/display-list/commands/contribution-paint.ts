import type { QuireDisplayCommand } from "@quirekit/renderer";
import type { QuireRetainedLayerContribution } from "../../layout/region-products";
import { resolveQuireLayerContributionProductId } from "../../layout/region-products/layer-contribution/identity";
import { resolveQuireViewLayerPlaneDescriptor } from "../../view-graph";
import type { QuireDisplayListOwnerCommandCollector, QuireSurfaceConfig } from "../types";
import { applyQuireDisplayCommandOpacity } from "../ownership";
import { applyQuireObjectSelectionSurfaceConfig } from "./object-selection";

/**
 * Appends one already ordered contribution to both composite and direct owner outputs.
 * @param commands - Composite command sink.
 * @param contribution - Retained product with exact ownership.
 * @param paintOrder - Accepted position within the containing paint group.
 * @param collector - Direct-owner command sink when in use.
 * @param surfaceConfig - Optional styling of the selection surface.
 * @param opacity - Transient presentation opacity.
 */
export function appendQuireLayerContributionBatch(
  commands: QuireDisplayCommand[],
  contribution: QuireRetainedLayerContribution,
  paintOrder: number,
  collector?: QuireDisplayListOwnerCommandCollector,
  surfaceConfig?: QuireSurfaceConfig,
  opacity?: number
): void {
  const contributionCommands = applyQuireDisplayCommandOpacity(
    applyQuireObjectSelectionSurfaceConfig(contribution.commands, surfaceConfig?.objectSelection), opacity
  );
  commands.push(...contributionCommands);
  collector?.append({
    productId: resolveQuireLayerContributionProductId(contribution),
    paintScope: contribution.paintSurface === "content" ? "layer-content" : "layer-overlay",
    paintOrder,
    commands: contributionCommands
  });
}

/**
 * Compares retained contributions from back to front using the canonical stack.
 * @param left - First contribution.
 * @param right - Second contribution.
 * @returns Negative when the first contribution must paint first; ties retain source order.
 */
export function compareQuireLayerContributionPaintOrder(
  left: QuireRetainedLayerContribution,
  right: QuireRetainedLayerContribution
): number {
  return resolveQuireViewLayerPlaneDescriptor(left.layer.plane).displayOrder
    - resolveQuireViewLayerPlaneDescriptor(right.layer.plane).displayOrder
    || (left.layer.zIndex ?? 0) - (right.layer.zIndex ?? 0)
    || (left.layer.priority ?? 0) - (right.layer.priority ?? 0);
}
