import type { DrawingFramePoint } from "@quirekit/drawing-geometry";
import { formatWorkbookColumn, workbookDrawingAnchorRange, type WorkbookDrawingPoint } from "@quirekit/workbook";
import type { WorkbookGridOptions } from "../../types";
import { moveGridConnector, moveGridConnectorBody } from "./connector";
import { drawingAnchor } from "./geometry";
import { moveGridDrawing } from "./motion";
import type { GridDrawingDrag, GridDrawingPreview, GridDrawingTarget } from "./types";

/** @param point - Destination drawing marker. @returns Workbook command's A1 plus subcell offsets. */
function drawingCorner({ row, column, x, y }: WorkbookDrawingPoint) {
  return { cell: formatWorkbookColumn(column) + (row + 1), x, y };
}

/** @param options - Host command and error boundary. @param preview - Unpublished rotation or outline during a drag.
 * @returns Pointer controller that commits once after release. */
export function bindDrawingGesture(options: WorkbookGridOptions, preview: (next: GridDrawingPreview | null) => void) {
  const { parent, workbook } = options;
  const browser = parent.ownerDocument.defaultView;
  let state: GridDrawingDrag | undefined;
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
  function project(drag: GridDrawingDrag, point: DrawingFramePoint): GridDrawingPreview | null {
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
    const next = project(current, { x: event.clientX, y: event.clientY });
    cancel();
    if (!next || !workbook.isEditable()) return;
    const { frame: destination, shape } = next;
    const rotate = current.handle === "rotate", adjusting = typeof current.handle === "number";
    const { x, y, width, height } = current.frame.rect;
    if (!shape && (rotate ? destination.rotation === current.frame.rotation
      : destination.rect.x === x && destination.rect.y === y && destination.rect.width === width && destination.rect.height === height)) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      const { drawingId: id } = current;
      const anchor = rotate || adjusting ? current.anchor : drawingAnchor(current.skeleton, destination.rect);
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
    /** @param event - Initial press. @param target - Picked drawing in the active viewport. */
    start(event: PointerEvent, { drawing, skeleton, scale, point, projectPointer, handle, placement, followed, connections }: GridDrawingTarget): void {
      const focus = drawing.selection;
      const drawingId = focus?.pictureId ?? focus?.shapeId ?? focus?.chartId;
      if (!drawingId || !workbook.isEditable() || !browser) return;
      cancel();
      try { parent.setPointerCapture(event.pointerId); } catch { return; }
      const picture = "picture" in drawing;
      const command = picture ? "updateFloatingPicture" : "shape" in drawing ? "updateFloatingShape" : "updateChart";
      state = { id: event.pointerId, drawingId, picture, command, revision: workbook.revision, skeleton, frame: placement.frame,
        scale, point, projectPointer, start: { x: event.clientX, y: event.clientY }, anchor: drawing.anchor, ...(handle !== undefined && { handle }),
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
