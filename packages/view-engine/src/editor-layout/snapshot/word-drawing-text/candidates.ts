import { createQuireSubtreePredicate, visitQuireMatchingDescendants, type QuireEditorState } from "@quirekit/core";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import { resolveQuireWordShapeTextInsets } from "../../../drawing/geometry";
import type { QuireDrawingModelProfile } from "../../../document-profile/types";
import type { QuireWordDrawingTextCandidate } from "./types";
import { isQuireTextWarpDrawn, resolveQuireDrawingTextInnerFrame } from "@quirekit/layout/block-flow";

/**
 * Collects valid text-box references in document order.
 *
 * @param state - Editor state containing live anchor attrs.
 * @param drawingModel - Drawing model reading anchor attrs.
 * @returns Unique drawing text candidates keyed by object identity.
 */
export function collectDrawingTextCandidates(
  state: QuireEditorState,
  drawingModel: QuireDrawingModelProfile
): readonly QuireWordDrawingTextCandidate[] {
  const anchorNodeType = drawingModel.anchorNodeType;
  if (anchorNodeType === null) return [];
  // Every section pass of one document reads the same candidates.
  let byModel = candidatesByDocument.get(state.doc);
  const known = byModel?.get(drawingModel);
  if (known !== undefined) return known;
  const candidates: QuireWordDrawingTextCandidate[] = [];
  const objectIds = new Set<string>();

  visitQuireMatchingDescendants(state.doc, readAnchorPredicate(anchorNodeType), (node, position) => {
    if (node.type.name !== anchorNodeType) {
      return true;
    }
    const attrs = drawingModel.readObject(node.attrs);
    const textBody = attrs?.drawing.textBody;
    if (
      attrs === undefined
      || (attrs.storyId === null && attrs.textFlow === undefined)
      || textBody == null
      || objectIds.has(attrs.objectId)
    ) {
      return false;
    }

    const textInsets = resolveQuireWordShapeTextInsets(attrs.drawing);
    const placement = attrs.placement;
    const textFrameGrowth = placement.layoutMode === "anchored" && placement.constrainToRegion
      && placement.constraintOwnerKind !== "table-cell" ? undefined : attrs.textFrameGrowth;
    objectIds.add(attrs.objectId);
    candidates.push({
      objectId: attrs.objectId,
      drawingId: attrs.drawing.drawingId,
      storyId: attrs.storyId,
      ...(attrs.textFlow === undefined ? {} : { textFlow: attrs.textFlow }),
      position,
      extent: attrs.drawing.extent,
      floating: placement.layoutMode === "anchored",
      ...(textFrameGrowth === undefined ? {} : { textFrameGrowth }),
      insets: textInsets,
      rotation: attrs.drawing.transform.rotation,
      ...(!textBody.wrapInside && textBody.warp && textBody.writingMode === undefined
        && textBody.autofit === "none" && !attrs.textFlow && isQuireTextWarpDrawn(textBody.warp)
        ? { preserveInlineExtent: true } : {}),
      fitFrame: textBody.autofit === "fit-frame", verticalAlignment: textBody.verticalAlignment,
      opacity: textBody.opacity ?? 1, ...(textBody.warp === undefined ? {} : { warp: textBody.warp }),
      ...(textBody.defaultColor === undefined ? {} : { defaultColor: textBody.defaultColor }),
      flipHorizontal: attrs.drawing.transform.flipHorizontal,
      flipVertical: attrs.drawing.transform.flipVertical,
      ...resolveQuireDrawingTextInnerFrame(attrs.drawing.extent, textInsets, textBody.writingMode)
    });
    return false;
  });

  if (byModel === undefined) {
    byModel = new WeakMap();
    candidatesByDocument.set(state.doc, byModel);
  }
  byModel.set(drawingModel, candidates);
  return candidates;
}

/** Candidates per immutable document and drawing model. */
const candidatesByDocument = new WeakMap<object, WeakMap<QuireDrawingModelProfile, readonly QuireWordDrawingTextCandidate[]>>();

/** Subtree tests per drawing anchor node type. */
const anchorPredicates = new Map<string, (node: ProseMirrorNode) => boolean>();

/**
 * @param anchorNodeType - Node type the drawing model reads anchors from.
 * @returns Whether a subtree holds such an anchor.
 */
function readAnchorPredicate(anchorNodeType: string): (node: ProseMirrorNode) => boolean {
  let predicate = anchorPredicates.get(anchorNodeType);
  if (predicate === undefined) {
    predicate = createQuireSubtreePredicate((node) => node.type.name === anchorNodeType);
    anchorPredicates.set(anchorNodeType, predicate);
  }
  return predicate;
}
