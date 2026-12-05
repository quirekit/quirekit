import type { DrawingFramePoint } from "@quirekit/drawing-geometry";
import { workbookDrawingAnchorRange } from "@quirekit/workbook";
import type { WorkbookGridOptions } from "../../types";
import { moveGridConnector, moveGridConnectorBody } from "./connector";
import { drawingAnchor, drawingCorner } from "./geometry";
import { gridDrawingGroupCommands, gridDrawingTransformCommand, projectGridDrawingGroup } from "./group";
import { moveGridDrawing } from "./motion";
import { gridDrawingId } from "./selection/identity";
import type { GridDrawingDrag, GridDrawingGroup, GridDrawingGroupDrag, GridDrawingPreview, GridDrawingTarget } from "./types";

/** @param options - Host command and error boundary. @param preview - Unpublished rotation or outline during a drag.
 * @returns Pointer controller that commits once after release. */
export function bindDrawingGesture(options: WorkbookGridOptions, preview: (next: GridDrawingPreview | null) => void) {
  const { parent, workbook } = options;
  const browser = parent.ownerDocument.defaultView;
  let state: GridDrawingDrag | GridDrawingGroupDrag | undefined;
  let frame: number | undefined;
  let latest: DrawingFramePoint | null = null;

  /** Releases the pointer and clears its transient rendering. */
  function cancel(): void {
    const previous = state;
    state = undefined;
    if (frame !== undefined) browser?.cancelAnimationFrame(frame);
    frame = undefined;
    latest = null;
    if (previous) {
      if (parent.hasPointerCapture(previous.id)) parent.releasePointerCapture(previous.id);
      preview(null);
    }
  }

  /** @param drag - Gesture at pickup. @param point - Latest pointer. @returns A transient drawing, if displaced. */
  function project(drag: GridDrawingDrag | GridDrawingGroupDrag, point: DrawingFramePoint): GridDrawingPreview | null {
    if ("group" in drag) return projectGridDrawingGroup(drag, point);
    const { handle, connector } = drag;
    if (connector && (typeof handle === "number" || handle === "connector-start" || handle === "connector-end")) {
      return moveGridConnector(drag, connector, handle, point);
    }
    const frame = moveGridDrawing(drag, point);
    if (!frame) return null;
    return connector ? moveGridConnectorBody(connector, drag.frame, frame) : { frame, live: Boolean(drag.followed || handle === "rotate") };
  }

  /** @param event - Captured pointer movement. */
  function update(event: PointerEvent): void {
    if (!state || event.pointerId !== state.id) return;
    event.preventDefault();
    event.stopPropagation();
    latest = { x: event.clientX, y: event.clientY };
    if (frame === undefined) frame = browser?.requestAnimationFrame(() => {
      frame = undefined;
      preview(latest && state ? project(state, latest) : null);
    });
  }

  /** @param event - Pointer release committing the resulting geometry once. */
  function finish(event: PointerEvent): void {
    if (!state || event.pointerId !== state.id) return;
    const current = state;
    const point = { x: event.clientX, y: event.clientY };
    const next = project(current, point);
    cancel();
    if (!workbook.isEditable()) return;
    if ("group" in current) {
      if (Math.hypot(point.x - current.start.x, point.y - current.start.y) < 4) return;
      event.preventDefault();
      event.stopPropagation();
      try {
        if (typeof current.group === "string") throw new Error(current.group);
        if (next?.members) options.onEdit([gridDrawingTransformCommand(current.transform!.groupId, current.skeleton, next.members)], current.revision);
        else if (next?.translation) options.onEdit(gridDrawingGroupCommands(current.group, current.skeleton, next.translation), current.revision);
      } catch (error) { options.onError(error); }
      return;
    }
    if (!next) return;
    const { frame: destination, shape } = next;
    const rotate = current.handle === "rotate", adjusting = typeof current.handle === "number";
    const { x, y, width, height } = current.frame.rect;
    if (!shape && (rotate ? destination.rotation === current.frame.rotation
      : destination.rect.x === x && destination.rect.y === y && destination.rect.width === width && destination.rect.height === height)) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      const { drawingId: id } = current;
      const anchor = rotate || adjusting ? current.anchor : drawingAnchor(current.skeleton, destination.rect, current.fixedPicture);
      // Geometry and relation changes share one commit, including an explicit detach when the end clears the snap radius.
      const params = rotate ? { id, rotation: destination.rotation } : adjusting ? { id, adjustments: shape?.adjustments } : {
        id, position: { from: drawingCorner(anchor.from), to: drawingCorner(anchor.to) },
        ...(shape?.connector && { rotation: 0, connector: {
          flipHorizontal: shape.connector.flipHorizontal ?? false, flipVertical: shape.connector.flipVertical ?? false,
          ...(current.handle === "connector-start" && { startConnection: shape.connector.startConnection ?? null }),
          ...(current.handle === "connector-end" && { endConnection: shape.connector.endConnection ?? null })
        } })
      };
      options.onEdit([{ name: current.command, target: workbookDrawingAnchorRange(anchor), params }], current.revision);
    } catch (error) { options.onError(error); }
  }

  /** @param event - Browser interruption of this captured pointer. */
  function lost(event: PointerEvent): void { if (event.pointerId === state?.id) cancel(); }

  parent.addEventListener("pointermove", update, true);
  parent.addEventListener("pointerup", finish, true);
  parent.addEventListener("pointercancel", lost, true);
  parent.addEventListener("lostpointercapture", lost, true);
  return {
    /** @param event - Initial press. @param target - Picked drawing in the active viewport.
     * @param group - Current multi-selection move basis. */
    start(event: PointerEvent, { drawing, skeleton, scale, point, projectPointer, handle, groupHandle, placement, followed, connections }: GridDrawingTarget,
      group?: GridDrawingGroup | string): void {
      const drawingId = gridDrawingId(drawing);
      if ((!drawingId && group === undefined) || !workbook.isEditable() || !browser) return;
      cancel();
      try { parent.setPointerCapture(event.pointerId); } catch { return; }
      const basis = { id: event.pointerId, revision: workbook.revision, skeleton, scale, start: { x: event.clientX, y: event.clientY } };
      if (group !== undefined) { state = { ...basis, group, transform: groupHandle }; return; }
      const picture = "picture" in drawing;
      const command = picture ? "updateFloatingPicture" : "shape" in drawing ? "updateFloatingShape" : "updateChart";
      state = { ...basis, drawingId: drawingId!, picture, fixedPicture: picture && drawing.resizeWithCells === false, command, frame: placement.frame,
        point, projectPointer, anchor: drawing.anchor, ...(handle !== undefined && { handle }),
        ...(connections && { connections }), ...(followed && { followed }),
        ...("shape" in drawing && drawing.shape.connector && { connector: placement.shape ?? drawing.shape }) };
    },
    cancel,
    /** Disconnects owned pointer handlers. */
    dispose(): void {
      cancel();
      parent.removeEventListener("pointermove", update, true);
      parent.removeEventListener("pointerup", finish, true);
      parent.removeEventListener("pointercancel", lost, true);
      parent.removeEventListener("lostpointercapture", lost, true);
    }
  };
}
