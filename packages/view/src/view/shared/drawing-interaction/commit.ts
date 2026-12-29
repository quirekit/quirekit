import { resolveDrawingOffsetPlacement, type DrawingAnchor, type DrawingAnchorPatch, type DrawingPlacementReferences } from "@quirekit/drawing-geometry";
import type { QuireEditor } from "@quirekit/core";
import type { QuireDrawingControllerCommitIntent } from "@quirekit/view-engine";
import { readMountedDrawingModel } from "./model";
import type { MountedDrawingAnchorRelocation } from "./types";

/**
 * Commits one completed drawing manipulation through the Word command boundary.
 *
 * @param editor - Editor receiving the single final command.
 * @param position - Exact source position before the anchor node.
 * @param attrs - Revalidated current anchor attributes.
 * @param intent - Final controller commit intent.
 * @param relocation - Optional target-page source ownership for a move.
 * @param references - Laid-out reference origins of the accepted occurrence.
 * @returns Whether the registered Word command accepted the update.
 */
export function commitMountedWordDrawingManipulation(
  editor: QuireEditor,
  position: number,
  attrs: DrawingAnchor,
  intent: QuireDrawingControllerCommitIntent,
  relocation?: MountedDrawingAnchorRelocation,
  references?: DrawingPlacementReferences
): boolean {
  const patch = createMountedWordDrawingManipulationPatch(attrs, intent, relocation, references);
  return patch !== undefined
    && readMountedDrawingModel(editor).updateAnchor(editor, {
      position,
      historyBoundary: true,
      attrs: patch,
      ...(relocation === undefined
        ? {}
        : { targetPosition: relocation.targetPosition })
    });
}

/**
 * Translates one final document-space controller intent into Word source intent.
 *
 * An aligned axis that has to move becomes the equivalent offset from the same reference,
 * read from the accepted layout, as Word does after a drag.
 *
 * @param attrs - Revalidated current anchor attributes.
 * @param intent - Final controller commit intent.
 * @param relocation - Optional target-page source and reference geometry.
 * @param references - Laid-out reference origins of the accepted occurrence.
 * @returns Word anchor patch, or undefined when source intent cannot represent it.
 */
export function createMountedWordDrawingManipulationPatch(
  attrs: DrawingAnchor,
  intent: QuireDrawingControllerCommitIntent,
  relocation?: MountedDrawingAnchorRelocation,
  references?: DrawingPlacementReferences
): DrawingAnchorPatch | undefined {
  const previous = intent.previousFrame;
  if (previous === undefined || intent.identity.objectId !== attrs.objectId
    || intent.identity.drawingId !== attrs.drawing.drawingId) return undefined;
  const deltaX = intent.frame.rect.x - previous.rect.x;
  const deltaY = intent.frame.rect.y - previous.rect.y;
  const { horizontalPosition: h, verticalPosition: v } = attrs;
  const placed = h.kind === "offset" && v.kind === "offset" ? undefined
    : references && resolveDrawingOffsetPlacement(attrs, previous.rect, references);
  const x = h.kind === "offset" ? h : placed?.horizontalPosition;
  const y = v.kind === "offset" ? v : placed?.verticalPosition;

  if (intent.kind === "move") {
    if (attrs.layoutMode === "inline") return relocation && {};
    if (x === undefined || y === undefined) return undefined;
    return {
      horizontalPosition: { ...x, offset: relocation === undefined
        ? x.offset + deltaX : relocation.frame.rect.x - relocation.inlineReferenceRect.x },
      verticalPosition: { ...y, offset: relocation === undefined
        ? y.offset + deltaY : relocation.frame.rect.y - relocation.blockReferenceRect.y }
    };
  }

  if (intent.kind === "resize" || intent.kind === "control") {
    if ((intent.kind === "control" && intent.drawing?.drawingId !== attrs.drawing.drawingId)
      || (deltaX !== 0 && x === undefined) || (deltaY !== 0 && y === undefined)) return undefined;
    return {
      drawing: {
        ...(intent.kind === "control" ? intent.drawing as typeof attrs.drawing : attrs.drawing),
        extent: { width: intent.frame.rect.width, height: intent.frame.rect.height }
      },
      ...(deltaX === 0 || x === undefined ? {} : { horizontalPosition: { ...x, offset: x.offset + deltaX } }),
      ...(deltaY === 0 || y === undefined ? {} : { verticalPosition: { ...y, offset: y.offset + deltaY } })
    };
  }

  return intent.kind === "rotate"
    ? { drawing: { ...attrs.drawing, transform: { ...attrs.drawing.transform, rotation: intent.frame.rotation } } }
    : undefined;
}
