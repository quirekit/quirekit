import type { DrawingFrameRect } from "@quirekit/drawing-geometry";
import { WorkbookError } from "../../../model/error";
import { selectWorkbookDrawingLayers, workbookDrawingLayers } from "../../../presentation/drawing/group/stack";
import { createWorkbookDrawingGroupTransform, workbookDrawingGroupFrame, workbookDrawingGroupHasExternalTargets,
  workbookTransformedBoundConnector } from "../../../presentation/drawing/group/transform";
import type { WorkbookDrawingGroupPlacement, WorkbookDrawingGroupTransformEdit } from "../../../presentation/drawing/group/types";
import { createWorkbookDrawingProjection } from "../../../presentation/drawing/layout";
import type { WorkbookDrawingProjection, WorkbookLayeredDrawing } from "../../../presentation/drawing/types";
import type { WorkbookFloatingShape } from "../../../presentation/shape/types";
import type { WorkbookDraftModel } from "../../draft/types";
import { attached, placeConnector } from "./shape";
import { workbookDraftDrawingStack } from "./stack";

type DrawingMember = Exclude<WorkbookLayeredDrawing, { kind: "chart" }>;

/** @param sheetId - Owning worksheet. @param rect - New frame before its rotation. @param axes - Authored worksheet geometry.
 * @returns Cell markers for the requested frame, rejecting a location that would require clamping. */
function memberAnchor(sheetId: string, { x, y, width, height }: DrawingFrameRect, axes: WorkbookDrawingProjection) {
  const anchor = { sheetId, from: axes.marker({ x, y }), to: axes.marker({ x: x + width, y: y + height }) };
  const actual = axes.bounds(anchor);
  if (![x - actual.x, y - actual.y, width - actual.width, height - actual.height].every(delta => Math.abs(delta) <= 1 / 9525 + 1e-8)) {
    throw new WorkbookError("invalid-input", "变换后的绘图超出工作表，请先移动组合或减小缩放比例。");
  }
  return anchor;
}

/** @param members - Full group in paint order. @param edit - Worksheet-independent request. @param axes - Authored worksheet geometry.
 * @param shapeAt - Shape lookup before this edit. @returns Exact new poses for the complete group. */
function relativePlacements(members: readonly DrawingMember[], { scale, rotation }: Extract<WorkbookDrawingGroupTransformEdit, { kind: "transform" }>,
  axes: WorkbookDrawingProjection, shapeAt: (id: string) => WorkbookFloatingShape | undefined): readonly WorkbookDrawingGroupPlacement[] {
  // Resolve bound endpoints before measuring the group. An attached connector follows its targets' axes.
  const basis = members.map(entry => {
    const line = entry.kind === "shape" && attached(entry.value) ? placeConnector(entry.value, axes, shapeAt) : undefined;
    const value = line ?? entry.value;
    return { value, line, frame: { rect: axes.bounds(value.anchor), rotation: value.rotation ?? 0 } };
  });
  const reference = basis.find(item => !item.line) ?? basis[0]!;
  const { rect } = workbookDrawingGroupFrame([reference.frame, ...basis.filter(item => item !== reference).map(item => item.frame)]);
  const transform = createWorkbookDrawingGroupTransform({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, rotation % 360, scale);
  return basis.map(({ value, frame, line }) => {
    const next = transform(frame);
    const directed = line && workbookTransformedBoundConnector(next, line.connector!);
    const result = directed ? directed.frame : next;
    return { id: value.id, anchor: memberAnchor(value.anchor.sheetId, result.rect, axes), rotation: result.rotation,
      ...(directed && { direction: { flipHorizontal: directed.flipHorizontal, flipVertical: directed.flipVertical } }) };
  });
}

/** @param model - Unpublished workbook and authorization. @param sheetId - Group owner. @param edit - Transform or measured placement for this frame. */
export function applyWorkbookDrawingGroupTransform(model: WorkbookDraftModel, sheetId: string, edit: WorkbookDrawingGroupTransformEdit): void {
  const layers = workbookDrawingLayers(workbookDraftDrawingStack(model, sheetId));
  const [layer] = selectWorkbookDrawingLayers(layers, [edit.id]);
  if (!layer?.group) throw new WorkbookError("invalid-input", "请选择要旋转或缩放的绘图组合。");
  if (edit.kind === "transform" && edit.scale === 1 && edit.rotation % 360 === 0) return;
  const { shapes, pictures, source, layout, dimensions } = model;
  const members = layer.members.filter(entry => entry.kind !== "chart");
  const selected = new Set(members.map(({ value }) => value.id));
  const before = new Map([...shapes.values()].map(shape => [shape.id, shape]));
  if (workbookDrawingGroupHasExternalTargets(members.flatMap(entry => entry.kind === "shape" ? [entry.value] : []))) {
    throw new WorkbookError("command-unavailable", "该组合包含连接到组外的线，请先将连接目标纳入组合或解除连接。");
  }
  const digitWidth = source.drawingDigitWidth;
  const axes = createWorkbookDrawingProjection(layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId), dimensions.read(sheetId),
    digitWidth !== undefined && Number.isInteger(digitWidth) && digitWidth >= 1 && digitWidth <= 256 ? digitWidth : undefined);
  const previousShape = (id: string) => before.get(id);
  const placements = edit.kind === "place" ? edit.placements : relativePlacements(members, edit, axes, previousShape);
  const byId = new Map(placements.map(pose => [pose.id.toLowerCase(), pose]));
  if (placements.length !== selected.size || byId.size !== selected.size || [...byId].some(([id]) => !selected.has(id))) {
    throw new WorkbookError("invalid-input", "绘图组合的位置必须包含当前组合的每个成员。");
  }

  // Install all future target frames before resolving internal lines and outside followers.
  const after = new Map(before);
  for (const entry of members) {
    const { value } = entry;
    const { anchor, rotation, direction } = byId.get(value.id)!;
    if (entry.kind === "picture") pictures.replace(entry.value, { ...entry.value, anchor, rotation });
    else after.set(value.id, { ...entry.value, anchor, rotation,
      ...(direction && entry.value.connector && { connector: { ...entry.value.connector, ...direction } }) });
  }
  const finalShape = (id: string) => after.get(id);
  for (const original of before.values()) {
    if (original.anchor.sheetId !== sheetId) continue;
    const { startConnection, endConnection } = original.connector ?? {};
    const own = selected.has(original.id);
    const follows = Boolean(startConnection && selected.has(startConnection.shapeId) || endConnection && selected.has(endConnection.shapeId));
    if (!own && !follows) continue;
    const oldLine = attached(original) ? placeConnector(original, axes, previousShape) : undefined;
    const next = own ? after.get(original.id)! : oldLine!;
    // Grid-authored anchors already account for visible row heights. Outside lines still need their linked ends updated.
    const placed = attached(next) && (edit.kind === "transform" || !own) ? placeConnector(next, axes, finalShape) : next;
    shapes.transfer(placed, original, oldLine?.anchor);
  }
}
