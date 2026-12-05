import { drawingFrameRotation, rotatedDrawingBounds, transformDrawingPoint, type DrawingFrame, type DrawingFramePoint } from "@quirekit/drawing-geometry";
import { workbookConnectorFrame, workbookConnectorFramePoints } from "../../shape/connections";
import type { WorkbookFloatingShape, WorkbookShapeConnector } from "../../shape/types";

/** @param shapes - Shapes and lines belonging to one complete group. @returns Whether any line attaches to an outside shape. */
export function workbookDrawingGroupHasExternalTargets(shapes: readonly WorkbookFloatingShape[]): boolean {
  const ids = new Set(shapes.map(shape => shape.id));
  return shapes.some(({ connector }) => [connector?.startConnection, connector?.endConnection].some(end => end && !ids.has(end.shapeId)));
}

/** @param frames - Member frames in sheet coordinates, beginning with the reference member.
 * @returns An enclosing frame in the reference member's local orientation. */
export function workbookDrawingGroupFrame(frames: readonly DrawingFrame[]): DrawingFrame {
  const reference = frames[0]!;
  const inverse = drawingFrameRotation(reference, true);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const { rect, rotation } of frames) {
    const center = transformDrawingPoint(inverse, { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const bounds = rotatedDrawingBounds({ rect: { ...rect, x: center.x - rect.width / 2, y: center.y - rect.height / 2 },
      rotation: rotation - reference.rotation });
    left = Math.min(left, bounds.x);
    top = Math.min(top, bounds.y);
    right = Math.max(right, bounds.x + bounds.width);
    bottom = Math.max(bottom, bounds.y + bounds.height);
  }
  // A group of collinear connectors still needs a frame for its handles.
  const width = Math.max(1, right - left), height = Math.max(1, bottom - top);
  const center = transformDrawingPoint(drawingFrameRotation(reference), { x: (left + right) / 2, y: (top + bottom) / 2 });
  return { rect: { x: center.x - width / 2, y: center.y - height / 2, width, height }, rotation: reference.rotation };
}

/** @param pivot - Shared fixed point in sheet pixels. @param rotation - Relative clockwise degrees. @param scale - Uniform size multiplier.
 * @returns A transform for all member centers, extents and angles, independent of the worksheet's cell markers. */
export function createWorkbookDrawingGroupTransform(pivot: DrawingFramePoint, rotation: number, scale: number) {
  const matrix = drawingFrameRotation({ rect: { ...pivot, width: 0, height: 0 }, rotation });

  /** @param frame - The member's sheet frame before this edit. @returns Its transformed position, size and angle. */
  return function transform({ rect, rotation: angle }: DrawingFrame): DrawingFrame {
    const center = transformDrawingPoint(matrix, {
      x: pivot.x + (rect.x + rect.width / 2 - pivot.x) * scale,
      y: pivot.y + (rect.y + rect.height / 2 - pivot.y) * scale
    });
    const width = rect.width * scale, height = rect.height * scale;
    return { rect: { x: center.x - width / 2, y: center.y - height / 2, width, height }, rotation: angle + rotation };
  };
}

/** @param frame - The directed line after transforming it with the group. @param connector - Original direction and attachments.
 * @returns An upright frame and preserved endpoint order for reprojection to the attached shapes. */
export function workbookTransformedBoundConnector(frame: DrawingFrame, connector: WorkbookShapeConnector) {
  const { start, end } = workbookConnectorFramePoints(frame, connector);
  return workbookConnectorFrame(start, end);
}
