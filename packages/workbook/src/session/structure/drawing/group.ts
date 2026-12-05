import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../../model/error";
import { selectWorkbookDrawingLayers, workbookDrawingLayers } from "../../../presentation/drawing/group/stack";
import type { WorkbookDrawingGroupEdit, WorkbookDrawingGroupRef } from "../../../presentation/drawing/group/types";
import type { WorkbookLayeredDrawing } from "../../../presentation/drawing/types";
import type { WorkbookDraftModel } from "../../draft/types";
import { workbookDraftDrawingStack, writeWorkbookDrawingStack } from "./stack";
import { applyWorkbookDrawingGroupTransform } from "./transform";

/** @param model - Current drawing placement authority. @param drawing - Eligible group member.
 * @param group - New outer group, or undefined to remove the outer layer.
 * @returns The same drawing with its updated ancestors. */
function updateOuterGroup(model: WorkbookDraftModel, drawing: WorkbookLayeredDrawing, group?: WorkbookDrawingGroupRef): WorkbookLayeredDrawing {
  if (drawing.kind === "chart") throw new WorkbookError("command-unavailable", "此组合可包含形状、连接线和浮动图片。");
  const previous = drawing.value.groupPath ?? [];
  const groupPath = group ? [group, ...previous] : previous.slice(1);
  const fixedSize = drawing.kind === "picture" && drawing.value.resizeWithCells === false;
  return drawing.kind === "picture" ? { ...drawing, value: { ...drawing.value, groupPath,
    ...(fixedSize && { resizeWithCells: true, anchor: model.pictures.cellAnchor(drawing.value) }) } }
    : { ...drawing, value: { ...drawing.value, groupPath } };
}

/** @param model - Candidate workbook. @param sheetId - Owner of all selected objects. @param edit - Grouping operation. */
export function applyWorkbookDrawingGroup(model: WorkbookDraftModel, sheetId: string, edit: WorkbookDrawingGroupEdit): void {
  if (edit.kind === "transform" || edit.kind === "place") {
    applyWorkbookDrawingGroupTransform(model, sheetId, edit);
    return;
  }
  const stack = workbookDraftDrawingStack(model, sheetId);
  const layers = workbookDrawingLayers(stack);
  const selected = selectWorkbookDrawingLayers(layers, edit.ids);
  const picked = new Set(selected.map(layer => layer.id));
  if (edit.kind === "ungroup") {
    if (selected.some(layer => !layer.group)) throw new WorkbookError("invalid-input", "请选择要解除的绘图组合。");
    const result = layers.flatMap(layer => picked.has(layer.id) ? layer.members.map(member => updateOuterGroup(model, member)) : layer.members);
    writeWorkbookDrawingStack(model, stack, result);
    return;
  }
  if (selected.length < 2) throw new WorkbookError("invalid-input", "请选择至少两个独立绘图对象或组合。");
  const group = { id: uuidv4(), name: edit.name?.trim() || "Group" };
  const front = selected.at(-1)!;
  const members = selected.flatMap(layer => layer.members.map(member => updateOuterGroup(model, member, group)));
  // A single group occupies the frontmost selected position, with its members in their prior order.
  const result = layers.flatMap(layer => layer === front ? members : picked.has(layer.id) ? [] : layer.members);
  writeWorkbookDrawingStack(model, stack, result);
}
