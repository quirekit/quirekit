import { drawingConnectionSiteCount, drawingFrameRotation, isLineDrawingPreset, resolveDrawingConnectionSites, transformDrawingPoint,
  type DrawingConnectionSite, type DrawingFrame, type DrawingFramePoint } from "@quirekit/drawing-geometry";
import { WorkbookError } from "../../model/error";
import type { WorkbookConnectorFrame, WorkbookFloatingShape, WorkbookShapeConnection, WorkbookShapeConnector } from "./types";

/** @param shape - Candidate target. @returns The preset used to resolve ordinary shape sites. */
function connectionPreset({ preset }: WorkbookFloatingShape) { return preset === "textBox" ? "rect" : preset; }

/** @param shape - Candidate target. @returns Number of sites that accept attachment. */
export function workbookShapeConnectionSiteCount(shape: WorkbookFloatingShape): number {
  const preset = connectionPreset(shape);
  return shape.connector || isLineDrawingPreset(preset) ? 0 : drawingConnectionSiteCount(preset);
}

/** @param shape - Eligible target. @param frame - Accepted or preview frame in sheet coordinates.
 * @returns Standard sites rotated around the same center as the shape artwork. */
export function workbookShapeConnectionSites(shape: WorkbookFloatingShape, frame: DrawingFrame): readonly DrawingConnectionSite[] {
  const { x, y, width, height } = frame.rect;
  if (width <= 0 || height <= 0 || !workbookShapeConnectionSiteCount(shape)) return [];
  const matrix = drawingFrameRotation(frame);
  return resolveDrawingConnectionSites(connectionPreset(shape), width, height, shape.adjustments)
    .map(site => ({ index: site.index, ...transformDrawingPoint(matrix, { x: x + site.x, y: y + site.y }) }));
}

/** @param connector - Candidate line reference. @param binding - One native endpoint attachment.
 * @param target - Referenced live shape. @returns Whether the target shares the sheet and supports the site. */
export function isWorkbookShapeConnection(connector: WorkbookFloatingShape, binding: WorkbookShapeConnection,
  target: WorkbookFloatingShape | undefined): boolean {
  return Boolean(target && target.id !== connector.id && target.anchor.sheetId === connector.anchor.sheetId
    && Number.isSafeInteger(binding.site) && binding.site >= 0 && binding.site < workbookShapeConnectionSiteCount(target));
}

/** @param shape - Candidate line. @param lookup - Shapes available in the same draft.
 * @throws {WorkbookError} For an unavailable or ineligible attachment. */
export function assertWorkbookShapeConnections(shape: WorkbookFloatingShape, lookup: (id: string) => WorkbookFloatingShape | undefined): void {
  for (const binding of [shape.connector?.startConnection, shape.connector?.endConnection]) {
    if (binding && !isWorkbookShapeConnection(shape, binding, lookup(binding.shapeId))) {
      throw new WorkbookError("invalid-input", "The connector target must be a shape on the same worksheet with the requested connection site.");
    }
  }
}

/** @param shapes - Resulting canonical drawing collection. */
export function assertWorkbookShapeConnectionGraph(shapes: ReadonlyMap<string, WorkbookFloatingShape>): void {
  for (const shape of shapes.values()) assertWorkbookShapeConnections(shape, id => shapes.get(id));
}

/** @param frame - Rectangle before path direction and rotation. @param connector - Path direction.
 * @returns Both physical points in native start-to-end order. */
export function workbookConnectorFramePoints({ rect: { x, y, width, height }, rotation }: DrawingFrame,
  { flipHorizontal, flipVertical }: WorkbookShapeConnector): { start: DrawingFramePoint; end: DrawingFramePoint } {
  const start = { x: x + (flipHorizontal ? width : 0), y: y + (flipVertical ? height : 0) };
  const end = { x: x + (flipHorizontal ? 0 : width), y: y + (flipVertical ? 0 : height) };
  if (!rotation) return { start, end };
  const matrix = drawingFrameRotation({ rect: { x, y, width, height }, rotation });
  return { start: transformDrawingPoint(matrix, start), end: transformDrawingPoint(matrix, end) };
}

/** @param start - Physical path origin. @param end - Physical path destination.
 * @returns An upright frame and the reflections that preserve direction. */
export function workbookConnectorFrame(start: DrawingFramePoint, end: DrawingFramePoint): WorkbookConnectorFrame {
  return { frame: { rect: { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
    width: Math.abs(start.x - end.x), height: Math.abs(start.y - end.y) }, rotation: 0 },
  flipHorizontal: start.x > end.x, flipVertical: start.y > end.y };
}

/** @param connector - Native line conventions and current endpoint bindings. @param frame - Fallback worksheet frame.
 * @param site - Connection-site lookup in the consumer's unscrolled coordinate space.
 * @returns Reprojected frame and orientation, or the original frame for an unbound connector. */
export function projectWorkbookConnectorFrame(connector: WorkbookShapeConnector, frame: DrawingFrame,
  site: (connection: WorkbookShapeConnection) => DrawingFramePoint | undefined): WorkbookConnectorFrame {
  const { startConnection, endConnection } = connector;
  if (!startConnection && !endConnection) return { frame, flipHorizontal: Boolean(connector.flipHorizontal), flipVertical: Boolean(connector.flipVertical) };
  const { start, end } = workbookConnectorFramePoints(frame, connector);
  return workbookConnectorFrame((startConnection && site(startConnection)) ?? start, (endConnection && site(endConnection)) ?? end);
}
