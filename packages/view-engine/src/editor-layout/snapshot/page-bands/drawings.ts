import type { QuireLayoutOwnerFacts } from "@quirekit/layout/products";
import type { QuireRect } from "@quirekit/renderer";
import { compileQuireInlineRetainedProducts } from "../../../layout/engine/inline/retained-product";
import { filterQuireInlineSourceCapabilitySidecarsBySourceAnchorIds } from "../../../layout/engine/inline/source-capability";
import {
  compileQuireInlineSourceVisualOccurrences,
  type QuireInlineSourceOccurrenceProjection,
  type QuireInlineSourceOccurrenceProjectionMode
} from "../../../layout/engine/pagination/projection/anchor-occurrence";
import { translateQuireLayoutAnchor } from "../../../layout/engine/pagination/projection/translate";
import type { QuireLayoutDocument } from "../../../layout/engine/types";
import { mergeQuireRetainedRegionProductSets } from "../../../layout/region-products";
import type { QuireStoryDrawingProducts } from "./types";

/**
 * Projects source-owned drawing data through the same occurrence used by its story.
 * @param source - Logical anchors and capabilities measured in story coordinates.
 * @param projection - Accepted receiving geometry and range in the paginated layout.
 * @param owner - Projected story owner for reading and interaction.
 * @param mode - Whether the projection covers the entire measured story.
 * @param clip - Optional clip of an inner drawing frame.
 * @returns Retained drawings and diagnostics for this occurrence.
 */
export function compileQuireStoryDrawingProducts(
  source: Pick<QuireStoryDrawingProducts, "anchors" | "sourceCapabilities">,
  projection: Omit<QuireInlineSourceOccurrenceProjection, "pageIndex"> & { readonly pageIndex: number | null },
  owner: QuireLayoutOwnerFacts | undefined,
  mode: QuireInlineSourceOccurrenceProjectionMode,
  clip?: QuireRect
): QuireStoryDrawingProducts {
  const { pageIndex } = projection;
  const occurrence = pageIndex === null
    ? { anchors: source.anchors.map(anchor => translateQuireLayoutAnchor(anchor, projection)), gaps: [] }
    : compileQuireInlineSourceVisualOccurrences({ anchors: source.anchors, projections: [{ ...projection, pageIndex }], mode });
  const anchors = owner === undefined ? occurrence.anchors
    : occurrence.anchors.map(anchor => ({ ...anchor, interactionScope: owner }));
  const sourceCapabilities = filterQuireInlineSourceCapabilitySidecarsBySourceAnchorIds(
    source.sourceCapabilities, anchors.map(anchor => anchor.sourceAnchorId)
  );
  const compilation = compileQuireInlineRetainedProducts(anchors, sourceCapabilities, clip);
  return { anchors, sourceCapabilities, occurrenceGaps: occurrence.gaps,
    regionProducts: compilation.products, placementGaps: compilation.placementGaps };
}

/**
 * Installs all products together so the occurrence is visible and has the same owner in hit testing.
 * @param document - Current paginated document and previously accepted products.
 * @param products - Inline drawing products from the accepted story occurrences.
 * @returns The document with complete drawing products from the stories.
 */
export function appendQuireStoryDrawingProducts(
  document: QuireLayoutDocument,
  products: readonly QuireStoryDrawingProducts[]
): QuireLayoutDocument {
  if (!products.some(product => product.anchors.length > 0 || product.occurrenceGaps.length > 0)) return document;
  const sourceCapabilities = new Map((document.sourceCapabilities ?? []).map(capability => [capability.sourceAnchorId, capability]));
  for (const product of products) {
    for (const capability of product.sourceCapabilities) sourceCapabilities.set(capability.sourceAnchorId, capability);
  }
  return {
    ...document,
    anchors: [...document.anchors, ...products.flatMap(product => product.anchors)],
    sourceCapabilities: [...sourceCapabilities.values()],
    anchorOccurrenceGaps: [...document.anchorOccurrenceGaps, ...products.flatMap(product => product.occurrenceGaps)],
    anchorPlacementGaps: [...document.anchorPlacementGaps, ...products.flatMap(product => product.placementGaps)],
    anchorRegionProducts: mergeQuireRetainedRegionProductSets([
      document.anchorRegionProducts, ...products.map(product => product.regionProducts)
    ]) ?? document.anchorRegionProducts
  };
}
