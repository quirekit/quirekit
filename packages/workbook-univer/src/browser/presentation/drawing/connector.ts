import { drawingFrameRotation, resolveDrawingAdjustmentHandles, solveDrawingAdjustment, transformDrawingPoint,
  type DrawingFrame, type DrawingFramePoint } from "@quirekit/drawing-geometry";
import { workbookConnectorFrame, workbookConnectorFramePoints, type WorkbookFloatingShape } from "@quirekit/workbook";
import type { GridConnectorHandle, GridConnectorSite, GridDrawingDrag, GridDrawingPreview } from "./types";

/** @param shape - Directed line definition. @param frame - Accepted or transient frame.
 * @returns Visual endpoints and guide handles in sheet coordinates. */
export function gridConnectorHandles(shape: WorkbookFloatingShape, frame: DrawingFrame): readonly (DrawingFramePoint & { handle: GridConnectorHandle })[] {
  if (!shape.connector || shape.preset === "textBox") return [];
  const { x, y, width, height } = frame.rect;
  if (width < 0 || height < 0 || !width && !height) return [];
  const { flipHorizontal, flipVertical } = shape.connector;
  const rotation = drawingFrameRotation(frame);
  /** @param local - Position before direction flags and rotation. @returns Sheet-space handle. */
  const position = (local: DrawingFramePoint): DrawingFramePoint => transformDrawingPoint(rotation, {
    x: x + (flipHorizontal ? width - local.x : local.x), y: y + (flipVertical ? height - local.y : local.y)
  });
  return [
    { ...position({ x: 0, y: 0 }), handle: "connector-start" },
    { ...position({ x: width, y: height }), handle: "connector-end" },
    ...resolveDrawingAdjustmentHandles(shape.preset, width, height, shape.adjustments)
      .filter(handle => Boolean(handle.x && width || handle.y && height))
      .map(handle => ({ ...position(handle.position), handle: handle.index }))
  ];
}

/** @param state - Pointer pickup and original line. @param shape - Line appearance at pickup.
 * @param handle - Selected endpoint or adjustment. @param pointer - Latest browser coordinates.
 * @returns Frame and directed stroke to preview, with no workbook writes. */
export function moveGridConnector(state: GridDrawingDrag, shape: WorkbookFloatingShape, handle: GridConnectorHandle,
  pointer: DrawingFramePoint): GridDrawingPreview | null {
  const dx = pointer.x - state.start.x, dy = pointer.y - state.start.y;
  if (Math.hypot(dx, dy) < 4 || !shape.connector || shape.preset === "textBox") return null;
  const { frame, skeleton } = state;
  const handles = gridConnectorHandles(shape, frame);
  const grabbed = handles.find(item => item.handle === handle);
  if (!grabbed) return null;
  // Pointer capture changes the event target. Reproject through the current pane's scroll even when crossing a frozen boundary.
  const projected = state.projectPointer(pointer);
  const current = { x: grabbed.x + (projected ? projected.x - state.point.x : dx / state.scale[0]),
    y: grabbed.y + (projected ? projected.y - state.point.y : dy / state.scale[1]) };
  if (typeof handle === "number") {
    // The shared preset solver works in local coordinates before reflection and rotation.
    const { x, y, width, height } = frame.rect;
    const local = transformDrawingPoint(drawingFrameRotation(frame, true), current);
    const adjustments = solveDrawingAdjustment({ preset: shape.preset, width, height, handle,
      adjustments: shape.adjustments ?? {}, point: {
        x: shape.connector.flipHorizontal ? width - (local.x - x) : local.x - x,
        y: shape.connector.flipVertical ? height - (local.y - y) : local.y - y
      } });
    return { frame, live: true, shape: { ...shape, adjustments } };
  }
  const zoom = Math.max(...state.scale, 0.1);
  const show = 14 / zoom;
  const sites = state.connections?.flatMap(candidate => {
    const { x, y, width, height } = candidate.bounds;
    return current.x >= x - show && current.x <= x + width + show && current.y >= y - show && current.y <= y + height + show
      ? candidate.sites : [];
  }) ?? [];
  let choice: GridConnectorSite | undefined, distance = 9 / zoom;
  for (const site of sites) {
    const delta = Math.hypot(site.x - current.x, site.y - current.y);
    if (delta <= distance) { choice = site; distance = delta; }
  }
  const moving = choice ?? current;
  const right = skeleton.columnWidthAccumulation.at(-1) ?? 0;
  const bottom = skeleton.rowHeightAccumulation.at(-1) ?? 0;
  /** @param point - Proposed visual endpoint. @returns Admitted point in the worksheet. */
  const clamp = (point: DrawingFramePoint): DrawingFramePoint => ({
    x: Math.max(0, Math.min(right, point.x)), y: Math.max(0, Math.min(bottom, point.y))
  });
  // Use the visual stationary endpoint. Reversing either axis preserves which marker belongs to the start.
  const start = handle === "connector-start" ? clamp(moving) : handles[0]!;
  const end = handle === "connector-end" ? clamp(moving) : handles[1]!;
  if (!choice && Math.hypot(end.x - start.x, end.y - start.y) < 0.5) return null;
  const pose = workbookConnectorFrame(start, end);
  const binding = choice && { shapeId: choice.shapeId, site: choice.site };
  const endField = handle === "connector-start" ? "startConnection" : "endConnection";
  return { frame: pose.frame, live: true, connectionSites: sites, ...(choice && { snappedSite: choice }),
    shape: { ...shape, rotation: 0, connector: { ...shape.connector, [endField]: binding,
      flipHorizontal: pose.flipHorizontal, flipVertical: pose.flipVertical } } };
}

/** @param shape - Connector at pickup. @param from - Its accepted worksheet frame. @param to - Provisional translated frame.
 * @returns A translated free end while any attached end stays on its shape. */
export function moveGridConnectorBody(shape: WorkbookFloatingShape, from: DrawingFrame, to: DrawingFrame): GridDrawingPreview | null {
  const connector = shape.connector!;
  if (!connector.startConnection && !connector.endConnection) return { frame: to, live: true };
  if (connector.startConnection && connector.endConnection) return null;
  const { start, end } = workbookConnectorFramePoints(from, connector);
  const dx = to.rect.x - from.rect.x, dy = to.rect.y - from.rect.y;
  const pose = workbookConnectorFrame(connector.startConnection ? start : { x: start.x + dx, y: start.y + dy },
    connector.endConnection ? end : { x: end.x + dx, y: end.y + dy });
  if (!pose.frame.rect.width && !pose.frame.rect.height) return null;
  return { frame: pose.frame, live: true,
    shape: { ...shape, connector: { ...connector, flipHorizontal: pose.flipHorizontal, flipVertical: pose.flipVertical } } };
}
