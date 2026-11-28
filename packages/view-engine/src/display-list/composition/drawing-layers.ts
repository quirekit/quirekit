import { doesQuireRectIntersectAny, type QuireRect } from "@quirekit/renderer";
import type { QuireLayoutRegionRef } from "@quirekit/layout/identity";
import type { QuireLayoutSnapshot } from "../../editor-layout";
import type { QuireLayoutNode } from "../../layout";
import type { QuireRetainedLayerContribution } from "../../layout/region-products";
import { isQuireRetainedLayerContributionActive } from "../../editor-layout/layer-contribution/activation";
import { compareQuireLayerContributionPaintOrder } from "../commands/contribution-paint";

/**
 * @param contribution - Retained product from the global layer index.
 * @returns Whether it paints as part of its owning drawing story.
 */
export function isQuireDrawingTextContentLayer(contribution: QuireRetainedLayerContribution): boolean {
  return contribution.paintSurface === "content" && contribution.interactionScope?.region.kind === "drawing-text";
}

/**
 * Indexes visible child layers by the exact story occurrence so each owning frame
 * paints its own children atomically. Controls still use their global overlay.
 * @param snapshot - Accepted immutable layout products.
 * @param clips - Optional realization window in document coordinates.
 * @returns Drawing-story layer lookup in local stacking order.
 */
export function createQuireDrawingTextLayerResolver(snapshot: QuireLayoutSnapshot, clips?: readonly QuireRect[]) {
  const byRegion = new Map<string, QuireRetainedLayerContribution[]>();
  for (const contribution of snapshot.layerContributions ?? []) {
    if (!isQuireDrawingTextContentLayer(contribution)
      || !isQuireRetainedLayerContributionActive(contribution, snapshot.state)
      || (clips !== undefined && !doesQuireRectIntersectAny(contribution.visualBounds ?? contribution.rect, clips))) continue;
    const key = occurrenceKey(contribution.interactionScope!.region);
    const members = byRegion.get(key);
    if (members === undefined) byRegion.set(key, [contribution]);
    else members.push(contribution);
  }
  for (const members of byRegion.values()) members.sort(compareQuireLayerContributionPaintOrder);
  /** @param root - The painted story occurrence. @returns Its sorted child layers. */
  return (root: QuireLayoutNode): readonly QuireRetainedLayerContribution[] => {
    const region = root.layoutOwner?.region;
    return region === undefined ? [] : byRegion.get(occurrenceKey(region)) ?? [];
  };
}

/** @param region - Story region reference. @returns Exact logical and visual identity. */
function occurrenceKey(region: QuireLayoutRegionRef): string {
  return JSON.stringify([region.rootId.value, region.regionId.value, region.visualInstanceId]);
}
