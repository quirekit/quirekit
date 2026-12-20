import { isValidInlineVisualExtent } from "./extent";
import type { QuireInlineSourcePlacementDeclaration } from "../source-placement";
import type { QuireInlinePlacementSource, QuireInlineVisualPlacementCompileResult } from "./types";
import { resolveAxisOrigin, readInlineReference, readBlockReference } from "./axes";
import { constrainPlacement } from "./constraints";
import { gap, isValidRect } from "./errors";
import { resolveQuireTurnedPagePlacementRect } from "./turned";

/**
 * Compiles one anchored-object declaration against explicit layout references.
 *
 * Both axes resolve before constraint handling. Any missing authority excludes
 * the entire placement so later retained products cannot observe half-valid
 * geometry.
 *
 * @param anchor - Visual occurrence carrying geometry and reference facts.
 * @param declaration - Renderer-neutral source placement declaration.
 * @returns Exact placement or typed gaps without geometric fallback.
 */
export function compileQuireInlineVisualPlacement(
  anchor: QuireInlinePlacementSource,
  declaration: QuireInlineSourcePlacementDeclaration
): QuireInlineVisualPlacementCompileResult {
  const extent = declaration.extent;
  if (!isValidInlineVisualExtent(extent)) {
    return gap(anchor, "invalid-extent", declaration.objectId,
      `Object "${declaration.objectId}" has an invalid extent or inline baseline.`);
  }

  if (declaration.layoutMode === "inline") {
    const inlineAnchor = anchor.placementReferences.anchor;
    return {
      status: "resolved",
      placement: {
        sourceAnchorId: anchor.sourceAnchorId,
        objectId: declaration.objectId,
        occurrence: anchor.occurrence,
        rect: {
          x: inlineAnchor.x,
          y: inlineAnchor.y + inlineAnchor.height - extent.blockSize,
          width: extent.inlineSize,
          height: extent.blockSize
        }
      }
    };
  }

  const inlineReference = readInlineReference(
    anchor.placementReferences,
    declaration.inlinePlacement.reference
  );
  if (inlineReference === undefined) {
    return gap(
      anchor,
      "missing-inline-reference",
      declaration.objectId,
      `Inline reference "${declaration.inlinePlacement.reference}" is unavailable for object "${declaration.objectId}".`,
      declaration.inlinePlacement.reference
    );
  }
  const blockReference = readBlockReference(
    anchor.placementReferences,
    declaration.blockPlacement.reference
  );
  if (blockReference === undefined) {
    return gap(
      anchor,
      "missing-block-reference",
      declaration.objectId,
      `Block reference "${declaration.blockPlacement.reference}" is unavailable for object "${declaration.objectId}".`,
      declaration.blockPlacement.reference
    );
  }
  if (!isValidRect(inlineReference) || !isValidRect(blockReference)) {
    return gap(anchor, "invalid-reference-geometry", declaration.objectId,
      `Object "${declaration.objectId}" references invalid layout geometry.`);
  }

  if (declaration.pageTurn === "vertical-rl") {
    const turned = resolveQuireTurnedPagePlacementRect(anchor.placementReferences, declaration);
    if (turned === undefined) {
      return gap(anchor, "invalid-reference-geometry", declaration.objectId,
        `Object "${declaration.objectId}" lacks the page references of its vertical page.`);
    }
    return { status: "resolved", placement: { sourceAnchorId: anchor.sourceAnchorId, objectId: declaration.objectId,
      occurrence: anchor.occurrence, rect: turned } };
  }

  const inlineOrigin = resolveAxisOrigin({
    anchor,
    objectId: declaration.objectId,
    axis: "inline",
    referenceRect: inlineReference,
    extent: extent.inlineSize,
    placement: declaration.inlinePlacement
  });
  if (typeof inlineOrigin !== "number") {
    return { status: "gap", gaps: [inlineOrigin] };
  }
  const blockOrigin = resolveAxisOrigin({
    anchor,
    objectId: declaration.objectId,
    axis: "block",
    referenceRect: blockReference,
    extent: extent.blockSize,
    placement: declaration.blockPlacement
  });
  if (typeof blockOrigin !== "number") {
    return { status: "gap", gaps: [blockOrigin] };
  }

  const requestedRect = {
    x: inlineOrigin,
    y: blockOrigin,
    width: extent.inlineSize,
    height: extent.blockSize
  };
  const constrained = constrainPlacement(anchor, declaration, requestedRect);
  if ("code" in constrained) {
    return { status: "gap", gaps: [constrained] };
  }

  return {
    status: "resolved",
    placement: {
      sourceAnchorId: anchor.sourceAnchorId,
      objectId: declaration.objectId,
      occurrence: anchor.occurrence,
      rect: constrained
    }
  };
}
