import { projectQuireSubLayoutRetainedProductsToPage } from "../../../layout/engine/pagination/projection/sub-layout-region-products";
import { matchesQuireRegionOccurrence } from "../../../layout/owner-facts/region";
import { cloneQuireTextFragmentWithLazyCaretStops } from "@quirekit/layout/text";
import {
  projectQuireLayoutBoxViewProductsToPage
} from "../../../layout/engine/pagination/projection/split-box/visual-instance";
import {
  projectQuireSubLayoutProjectionVisualInstance
} from "../../../layout/engine/pagination/projection/sub-layout-visual-instance";
import type { QuireLayoutBox } from "../../../layout/engine/types";
import type {
  QuireLayoutBoxSubLayoutFragment
} from "../../../layout/engine/sub-layout";
import { identifyQuireStoryTableOccurrence } from "./table-identity";

/**
 * Reidentifies a repeated story layout and all nested paint geometry.
 *
 * @param box - Layout box belonging to a repeated source tree.
 * @param suffix - Visual-instance suffix appended to snapshot-local ids.
 * @param pageIndex - Zero-based physical page that owns the occurrence.
 * @param clip - Installed document-space extent of the page or drawing that owns the story.
 * @returns The same layout shape with occurrence ids and unchanged logical ownership.
 */
export function identifyQuireStoryLayoutOccurrence<Layout extends QuireLayoutBox>(
  box: Layout,
  suffix: string,
  pageIndex: number,
  clip = box.paintBounds ?? box.rect
): Layout {
  const viewProducts = projectNestedBoxViewProducts(box, suffix, pageIndex, clip);
  const textFragments = box.textFragments?.map((fragment) =>
    cloneQuireTextFragmentWithLazyCaretStops({
      source: fragment,
      id: `${fragment.id}:${suffix}`,
      range: fragment.range,
      rect: fragment.rect,
      baseline: fragment.baseline
    })
  );
  const nodeHandle = box.nodeHandle === undefined
    ? undefined
    : { ...box.nodeHandle, id: `${box.nodeHandle.id}:${suffix}` };
  const subLayoutFragments = box.subLayoutFragments?.map((fragment) =>
    identifySubLayoutFragment(fragment, suffix)
  );
  const children = "children" in box && Array.isArray(box.children)
    ? box.children.map((child) => identifyQuireStoryLayoutOccurrence(child, suffix, pageIndex, clip))
    : undefined;

  return {
    ...box,
    ...viewProducts,
    id: `${box.id}:${suffix}`,
    ...(box.table === undefined ? {} : { table: identifyQuireStoryTableOccurrence(box.table, suffix) }),
    ...(textFragments === undefined ? {} : { textFragments }),
    ...(nodeHandle === undefined ? {} : { nodeHandle }),
    ...(subLayoutFragments === undefined ? {} : { subLayoutFragments }),
    ...(children === undefined ? {} : { children })
  };
}

/**
 * Scopes one retained child-flow result to a repeated story occurrence.
 *
 * @param fragment - Translated child-flow fragment owned by a nested provider.
 * @param occurrenceId - Stable page-local story occurrence id.
 * @returns Fragment whose retained primary region is snapshot-unique.
 */
function identifySubLayoutFragment(
  fragment: QuireLayoutBoxSubLayoutFragment,
  occurrenceId: string
): QuireLayoutBoxSubLayoutFragment {
  const projection = fragment.subLayout;
  const scopedResultId = `${occurrenceId}:${projection.geometry.id}`;
  return {
    ...fragment,
    subLayout: projectQuireSubLayoutProjectionVisualInstance({
      ...projection,
      geometry: { ...projection.geometry, id: scopedResultId },
      view: { ...projection.view, resultId: scopedResultId }
    })
  };
}

/**
 * Projects one nested story box into the enclosing repeated occurrence.
 *
 * The story root is already projected by its placement authority. Nested
 * providers, such as Word tables, retain independent regions that also need
 * page-local identity while preserving their exact installed visual geometry.
 *
 * @param box - Translated layout box inside the repeated story.
 * @param occurrenceId - Stable page-local story occurrence id.
 * @param pageIndex - Zero-based physical page that owns the occurrence.
 * @param clip - Bounds of the installed story on the page.
 * @returns Page-local view products, or an empty object when none are needed.
 */
function projectNestedBoxViewProducts(
  box: QuireLayoutBox,
  occurrenceId: string,
  pageIndex: number,
  clip: QuireLayoutBox["rect"]
): Pick<QuireLayoutBox, "viewRegion" | "regionProducts" | "layoutOwner"> {
  const { viewRegion, regionProducts } = box;
  const priorId = viewRegion?.visualInstanceId;
  const visualInstanceId = priorId === undefined || priorId === occurrenceId ? occurrenceId : `${occurrenceId}:${priorId}`;
  const installed = viewRegion && regionProducts?.regions.find(region => matchesQuireRegionOccurrence(region.ref, viewRegion));
  const rect = installed?.rect ?? box.rect;
  const mixed = regionProducts?.regions.some(region => !viewRegion || !matchesQuireRegionOccurrence(region.ref, viewRegion));
  const primary = viewRegion && priorId !== occurrenceId
    ? projectQuireLayoutBoxViewProductsToPage(mixed ? { ...box, regionProducts: undefined } : box, pageIndex, rect, visualInstanceId)
    : {};
  // Nested controls already use document coordinates. Scope their installed geometry and all associated products together.
  if (!mixed || !regionProducts) return primary;
  return { ...primary, regionProducts: projectQuireSubLayoutRetainedProductsToPage({
    products: regionProducts, primaryRegion: viewRegion, primaryPageRect: rect,
    visualInstanceId, sourceClip: clip, translation: { dx: 0, dy: 0 }, retainPartialText: true
  }) };
}
