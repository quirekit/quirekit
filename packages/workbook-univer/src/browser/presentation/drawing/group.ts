import { drawingFrameRotation, rotateDrawingFrame, transformDrawingPoint, type DrawingFrame, type DrawingFramePoint } from "@quirekit/drawing-geometry";
import { createWorkbookDrawingGroupTransform, workbookDrawingAnchorRange, workbookDrawingGroupFrame, workbookDrawingGroupHasExternalTargets, workbookTransactionCommandLimit,
  workbookTransformedBoundConnector, type WorkbookCommandCall } from "@quirekit/workbook";
import type { WorkbookGridObject } from "../../types";
import { drawingAnchor, drawingCorner } from "./geometry";
import { drawingHandleAxes } from "./handles";
import { limitGridDrawingTranslation, translatedGridDrawingRect } from "./motion";
import { gridDrawingId } from "./selection/identity";
import type { GridDrawingGroup, GridDrawingGroupDrag, GridDrawingGroupHandle, GridDrawingPlacement, GridDrawingPreview } from "./types";

/** @param drawings - Current focus. @returns Why the members cannot all participate in one edit, if applicable. */
export function gridDrawingBatchRestriction(drawings: readonly WorkbookGridObject[]): string | undefined {
  if (drawings.length > workbookTransactionCommandLimit) return "选中的对象超过一次可编辑的数量，请减少选中的对象。";
  if (drawings.some(drawing => !gridDrawingId(drawing))) return "所选对象中包含只读绘图，请取消选中这些对象后再编辑。";
}

/** @param drawings - Drawings selected on one worksheet. @param placement - Native coordinate mapping.
 * @param transform - Whether the edit uses the single complete-group command.
 * @returns An atomic move basis or the reason it cannot be moved as a whole. */
export function prepareGridDrawingGroup(drawings: readonly WorkbookGridObject[],
  placement: (drawing: WorkbookGridObject) => GridDrawingPlacement, transform = false): GridDrawingGroup | string {
  const blocked = transform ? undefined : gridDrawingBatchRestriction(drawings);
  if (blocked) return blocked;
  const ids = new Set(drawings.map(gridDrawingId));
  const shapes: GridDrawingGroup["members"][number][] = [], lines: GridDrawingGroup["members"][number][] = [];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  // Targets move first so the Workbook draft can resolve all of the line's binding sites at their final locations.
  for (const drawing of drawings) {
    const connector = "shape" in drawing ? drawing.shape.connector : undefined;
    if ((connector?.startConnection && !ids.has(connector.startConnection.shapeId))
      || (connector?.endConnection && !ids.has(connector.endConnection.shapeId))) {
      return "请同时选中连接线所连接的形状，再整体移动。";
    }
    const placed = placement(drawing);
    const { frame } = placed;
    const { x, y, width, height } = frame.rect;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
    (connector ? lines : shapes).push({ drawing, ...placed });
  }
  return { members: [...shapes, ...lines], bounds: { x: left, y: top, width: right - left, height: bottom - top } };
}

/** @param drawings - Active drawing selection. @returns The single persisted group selected as a whole. */
export function selectedGridDrawingGroup(drawings: readonly WorkbookGridObject[]) {
  const group = drawings[0]?.selection?.group;
  return group && drawings.every(drawing => drawing.selection?.group?.id === group.id) ? group : undefined;
}

/** @param drawings - One complete group. @returns Whether all connector targets are included in the group. */
export function canTransformGridDrawingGroup(drawings: readonly WorkbookGridObject[]): boolean {
  return !workbookDrawingGroupHasExternalTargets(drawings.flatMap(drawing => "shape" in drawing ? [drawing.shape] : []));
}

/** @param drawings - Group in its original paint order. @param placement - Current unscrolled frames.
 * @returns An oriented enclosing frame shared by pointer pickups and the painter. */
export function gridDrawingGroupFrame(drawings: readonly WorkbookGridObject[], placement: (drawing: WorkbookGridObject) => GridDrawingPlacement) {
  const frames = drawings.map(drawing => placement(drawing).frame);
  const unbound = drawings.findIndex(drawing => !("shape" in drawing) || !drawing.shape.connector?.startConnection && !drawing.shape.connector?.endConnection);
  if (unbound > 0) frames.unshift(frames.splice(unbound, 1)[0]!);
  return workbookDrawingGroupFrame(frames);
}

/** @param basis - Captured selection frame and handle. @param delta - Pointer displacement in unscaled sheet pixels.
 * @returns Fixed point, relative rotation and proportional factor for this gesture. */
function groupTransformInput({ frame, handle, point }: GridDrawingGroupHandle, delta: DrawingFramePoint) {
  const { x, y, width, height } = frame.rect;
  const center = { x: x + width / 2, y: y + height / 2 };
  if (handle === "rotate") {
    const angle = rotateDrawingFrame(frame, point, { x: point.x + delta.x, y: point.y + delta.y }).rotation;
    return { pivot: center, rotation: angle - frame.rotation, scale: 1 };
  }
  const [across, down] = drawingHandleAxes(handle);
  const matrix = drawingFrameRotation(frame);
  const pivot = transformDrawingPoint(matrix, { x: center.x - across * width / 2, y: center.y - down * height / 2 });
  const active = transformDrawingPoint(matrix, { x: center.x + across * width / 2, y: center.y + down * height / 2 });
  const dx = active.x - pivot.x, dy = active.y - pivot.y;
  const scale = Math.max(Math.min(1, 12 / Math.max(width, height)), 1 + (delta.x * dx + delta.y * dy) / (dx * dx + dy * dy));
  return { pivot, rotation: 0, scale };
}

/** @param group - Accepted member placements. @param frame - Oriented group frame. @param skeleton - Active worksheet geometry.
 * @param rotation - Relative clockwise degrees. @param scale - Uniform multiplier. @param pivot - Fixed point in sheet coordinates.
 * @returns Live geometry for all members, when it fits in the installed sheet. */
export function projectGridDrawingTransform(group: GridDrawingGroup, frame: DrawingFrame, skeleton: GridDrawingGroupDrag["skeleton"],
  rotation: number, scale = 1, pivot = { x: frame.rect.x + frame.rect.width / 2, y: frame.rect.y + frame.rect.height / 2 }): GridDrawingPreview | null {
  if (Math.abs(rotation % 360) < 1e-8 && Math.abs(scale - 1) < 1e-8) return null;
  const transform = createWorkbookDrawingGroupTransform(pivot, rotation, scale);
  const right = skeleton.columnWidthAccumulation.at(-1) ?? 0, bottom = skeleton.rowHeightAccumulation.at(-1) ?? 0;
  const members = new Map<WorkbookGridObject, GridDrawingPlacement>();
  for (const { drawing, frame, shape } of group.members) {
    let placement: GridDrawingPlacement = { frame: transform(frame) };
    const line = shape ?? ("shape" in drawing ? drawing.shape : undefined);
    const connector = line?.connector;
    if (line && connector && (connector.startConnection || connector.endConnection)) {
      const { frame, flipHorizontal, flipVertical } = workbookTransformedBoundConnector(placement.frame, connector);
      placement = { frame, shape: { ...line, connector: { ...connector, flipHorizontal, flipVertical } } };
    }
    const { x, y, width, height } = placement.frame.rect;
    if (x < -1e-8 || y < -1e-8 || x + width > right + 1e-8 || y + height > bottom + 1e-8) return null;
    members.set(drawing, placement);
  }
  return { frame: transform(frame), members, live: true };
}

/** @param drag - Pickup coordinates and group bounds. @param point - Latest point in viewport CSS pixels.
 * @returns The single displacement sufficient to preview the whole selection. */
export function projectGridDrawingGroup(drag: GridDrawingGroupDrag, point: DrawingFramePoint): GridDrawingPreview | null {
  if (typeof drag.group === "string") return null;
  const x = point.x - drag.start.x, y = point.y - drag.start.y;
  if (Math.hypot(x, y) < 4) return null;
  const delta = { x: x / drag.scale[0], y: y / drag.scale[1] };
  if (drag.transform) {
    const { pivot, rotation, scale } = groupTransformInput(drag.transform, delta);
    return projectGridDrawingTransform(drag.group, drag.transform.frame, drag.skeleton, rotation, scale, pivot);
  }
  const translation = limitGridDrawingTranslation(drag.group.bounds, drag.skeleton, delta);
  if (!translation.x && !translation.y) return null;
  return { frame: { rect: translatedGridDrawingRect(drag.group.bounds, translation), rotation: 0 }, translation, live: true };
}

/** @param id - Group identity. @param skeleton - Worksheet geometry. @param members - Final preview of all poses.
 * @returns One group-edit command. */
export function gridDrawingTransformCommand(id: string, skeleton: GridDrawingGroupDrag["skeleton"],
  members: NonNullable<GridDrawingPreview["members"]>): WorkbookCommandCall {
  const placements = [...members].map(([drawing, { frame, shape }]) => {
    const anchor = drawingAnchor(skeleton, frame.rect);
    const line = shape?.connector;
    return { id: gridDrawingId(drawing)!, position: { from: drawingCorner(anchor.from), to: drawingCorner(anchor.to) },
      rotation: frame.rotation, ...(line && { direction: { flipHorizontal: Boolean(line.flipHorizontal), flipVertical: Boolean(line.flipVertical) } }) };
  });
  return { name: "transformDrawingGroup", target: workbookDrawingAnchorRange(members.keys().next().value!.anchor),
    params: { id, placements } };
}

/** @param group - Accepted members. @param skeleton - Original worksheet geometry. @param delta - Final displacement.
 * @returns Ordered native drawing updates for one workbook transaction. */
export function gridDrawingGroupCommands(group: GridDrawingGroup, skeleton: GridDrawingGroupDrag["skeleton"], delta: DrawingFramePoint): WorkbookCommandCall[] {
  return group.members.map(({ drawing, frame }) => {
    const id = gridDrawingId(drawing)!;
    const name = "shape" in drawing ? "updateFloatingShape" : "picture" in drawing ? "updateFloatingPicture" : "updateChart";
    const anchor = drawingAnchor(skeleton, translatedGridDrawingRect(frame.rect, delta), "picture" in drawing && drawing.resizeWithCells === false);
    return { name, target: workbookDrawingAnchorRange(anchor), params: { id, position: { from: drawingCorner(anchor.from), to: drawingCorner(anchor.to) } } };
  });
}
