import { intersectQuireRects, type QuireRect } from "@quirekit/renderer";
import type { QuireHitTarget, QuireLayoutBox } from "../../types";
import {
  normalizeQuireViewInteractionHitLayerFacts,
  resolveQuireViewLayerTargetFacts
} from "../../../../view-graph";
import { createQuireSubLayoutQueryProductOwner } from "../owner";
import { getQuireSubLayoutTextOccurrenceKey } from "../text-identity";
import { clipQuireSubLayoutTextLine } from "../text-line-clip";
import type {
  QuireSubLayoutCaretStop,
  QuireSubLayoutInputAnchor,
  QuireSubLayoutProjection,
  QuireSubLayoutQueryProducts,
  QuireSubLayoutSelectionRect
} from "../types";
import {
  createQuireSubLayoutQueryProductsWithLazyCarets,
  joinQuireSubLayoutQueryPositionRanges,
  readQuireSubLayoutQueryPositionRange
} from "../lazy-products";
import { readQuireSubLayoutFragments } from "./fragments";

/**
 * Adapts retained sub-layout query products onto the mounted snapshot node.
 *
 * @param box - Engine layout box that may retain sub-layout fragments.
 * @param snapshotClipRects - Active snapshot clip rectangles, or undefined.
 * @param intersectsClip - Predicate for filtering document-space rectangles.
 * @returns Aggregated query products, or undefined when none are retained.
 */
export function adaptQuireSubLayoutQueryProductsForSnapshot(
  box: QuireLayoutBox,
  snapshotClipRects: readonly QuireRect[] | undefined,
  intersectsClip: (rect: QuireRect, clipRects: readonly QuireRect[] | undefined) => boolean
): QuireSubLayoutQueryProducts | undefined {
  const fragments = readQuireSubLayoutFragments(box);

  if (fragments.length === 0) {
    return undefined;
  }

  // Select line fragments first so viewport clipping cannot retain a visible
  // line while removing its shorter run caret rectangles or horizontal endpoints.
  // Products are clipped and filtered before the single copy that adds ownership;
  // the products of one fragment share its owner, which depends only on the projection.
  const selectionRects: QuireSubLayoutSelectionRect[] = [];
  const hitTargets: QuireHitTarget[] = [];
  for (const fragment of fragments) {
    const projection = fragment.subLayout;
    const ownerOf = createOwnerSlot(projection);
    selectVisibleSelectionRects(projection, snapshotClipRects, intersectsClip, ownerOf, selectionRects);
    for (const target of projection.view.queryProducts.hitTargets) {
      const rect = intersectQuireRects(target.rect, projection.geometry.interactionClip);
      if (rect !== null && intersectsClip(rect, snapshotClipRects)) {
        hitTargets.push(normalizeQuireSubLayoutHitTargetForSnapshot(target, rect, projection, ownerOf));
      }
    }
  }

  // Caret stops and input anchors hold several objects per character and are read
  // only when an interaction queries the cell, so they are filtered on first read.
  return createQuireSubLayoutQueryProductsWithLazyCarets({ selectionRects, hitTargets }, () => {
    const caretStops: QuireSubLayoutCaretStop[] = [], inputAnchors: QuireSubLayoutInputAnchor[] = [];
    for (const fragment of fragments) {
      const projection = fragment.subLayout;
      const queryProducts = projection.view.queryProducts;
      const ownerOf = createOwnerSlot(projection);
      const textOccurrenceKeys = new Set<string>();
      selectVisibleSelectionRects(projection, snapshotClipRects, intersectsClip, ownerOf, undefined, textOccurrenceKeys);
      for (const stop of queryProducts.caretStops) {
        if (textOccurrenceKeys.has(getQuireSubLayoutTextOccurrenceKey(stop))) {
          caretStops.push({ ...stop, queryOwner: stop.queryOwner ?? ownerOf() });
        }
      }
      for (const anchor of queryProducts.inputAnchors) {
        const rect = intersectQuireRects(anchor.rect, projection.geometry.interactionClip);
        if (rect !== null && intersectsClip(rect, snapshotClipRects)) {
          inputAnchors.push({ ...anchor, rect, queryOwner: anchor.queryOwner ?? ownerOf() });
        }
      }
    }
    return { caretStops, inputAnchors };
  }, joinQuireSubLayoutQueryPositionRanges(
    fragments.map((fragment) => readQuireSubLayoutQueryPositionRange(fragment.subLayout.view.queryProducts))
  ));
}

/**
 * @param projection - Sub-layout projection.
 * @returns Function creating its shared query owner on first use.
 */
function createOwnerSlot(projection: QuireSubLayoutProjection): () => ReturnType<typeof createQuireSubLayoutQueryProductOwner> {
  let owner: ReturnType<typeof createQuireSubLayoutQueryProductOwner> | undefined;
  return () => owner ??= createQuireSubLayoutQueryProductOwner(projection);
}

/**
 * Selects the selection rectangles of one sub-layout that remain visible after clipping.
 *
 * @param projection - Sub-layout projection.
 * @param snapshotClipRects - Active snapshot clip rectangles, or undefined.
 * @param intersectsClip - Predicate for filtering document-space rectangles.
 * @param ownerOf - Shared owner of this projection's products.
 * @param selected - Receives the clipped rectangles, when wanted.
 * @param textOccurrenceKeys - Receives the text occurrence key of every visible line, when wanted.
 */
function selectVisibleSelectionRects(
  projection: QuireSubLayoutProjection,
  snapshotClipRects: readonly QuireRect[] | undefined,
  intersectsClip: (rect: QuireRect, clipRects: readonly QuireRect[] | undefined) => boolean,
  ownerOf: () => ReturnType<typeof createQuireSubLayoutQueryProductOwner>,
  selected?: QuireSubLayoutSelectionRect[],
  textOccurrenceKeys?: Set<string>
): void {
  for (const product of projection.view.queryProducts.selectionRects) {
    const rect = clipQuireSubLayoutTextLine(product.rect, projection.geometry.interactionClip);
    if (rect === null) continue;
    const visible = intersectsClip(rect, snapshotClipRects)
      || (rect.width === 0 && snapshotClipRects?.some((clip) => clipQuireSubLayoutTextLine(rect, clip) !== null) === true);
    if (!visible) continue;
    // The key reads the product's own owner, before the shared owner is filled in.
    textOccurrenceKeys?.add(getQuireSubLayoutTextOccurrenceKey(product));
    selected?.push({ ...product, rect, queryOwner: product.queryOwner ?? ownerOf() });
  }
}

/**
 * Normalizes a sub-layout hit target for mounted snapshot query consumers.
 *
 * @param target - Sub-layout hit target to normalize.
 * @param rect - Target rectangle clipped to the sub-layout interaction clip.
 * @param result - Sub-layout result that owns the query product.
 * @param ownerOf - Shared owner of the fragment's products.
 * @returns Hit target with inherited retained region, layer, and pointer policy.
 */
function normalizeQuireSubLayoutHitTargetForSnapshot(
  target: QuireHitTarget,
  rect: QuireRect,
  result: QuireSubLayoutProjection,
  ownerOf: () => NonNullable<QuireHitTarget["queryOwner"]>
): QuireHitTarget {
  const facts = resolveQuireViewLayerTargetFacts(target);
  const queryOwner = target.queryOwner ?? ownerOf();
  const ownership = result.view.root.ownership;
  const owner = ownership.status === "resolved" ? ownership.owner : undefined;

  return {
    ...target,
    rect,
    queryOwner,
    ...(target.viewRegion !== undefined || queryOwner.region === undefined
      ? {}
      : { viewRegion: queryOwner.region }),
    ...(target.source !== undefined || owner === undefined
      ? {}
      : { source: owner.source }),
    ...(target.capabilities !== undefined || owner === undefined
      ? {}
      : { capabilities: owner.capabilities }),
    layer: facts.layer,
    pointerPolicy: facts.pointerPolicy,
    ...(target.interactionHit === undefined
      ? {}
      : {
          interactionHit: normalizeQuireViewInteractionHitLayerFacts(
            target.interactionHit,
            facts
          )
        })
  };
}

