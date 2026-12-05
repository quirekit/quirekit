import { sheetContentViewportKeys, Vector2, type IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { UniverGridWorkbook, WorkbookGridObject } from "../../../types";
import { drawingGroupHandle, drawingHandle } from "../handles";
import type { WorkbookDrawings } from "../layer";
import type { GridDrawingTarget } from "../types";
import { gridDrawingId } from "./identity";

/** @param renders - Native canvas owner. @param workbook - Current grid facade. @param layer - Its drawing geometry.
 * @param event - Pointer on the native sheet. @param selected - Sole drawing eligible for individual handle hits.
 * @param groupHandles - Whether a grouped selection can own this press.
 * @returns A drawn object, null for cells or headers, or undefined for other controls. */
export function hitGridDrawingTarget(renders: IRenderManagerService, workbook: UniverGridWorkbook, layer: WorkbookDrawings,
  event: MouseEvent, selected?: WorkbookGridObject, groupHandles = false): GridDrawingTarget | null | undefined {
  const render = renders.getRenderUnitById(workbook.getId());
  if (!render || event.target !== render.engine.getCanvasElement()) return undefined;
  const { scene } = render;
  const offset = scene.getCoordRelativeToViewport(Vector2.FromArray([event.offsetX, event.offsetY]));
  const viewport = scene.findViewportByPosToScene(offset);
  if (viewport?.pickScrollBar(offset)) return undefined;
  if (!viewport || !sheetContentViewportKeys.some(key => key === viewport.viewportKey)) return null;
  const sheet = workbook.getActiveSheet();
  const skeleton = sheet.getSkeleton();
  if (!skeleton) return undefined;
  // Both hit testing and painting use sheet CSS pixels. Univer supplies the current viewport transform.
  const scroll = scene.getViewportScrollXY(viewport);
  const scale = scene.getAncestorScale();
  const x = offset.x / scale.scaleX + scroll.x - skeleton.rowHeaderWidthAndMarginLeft;
  const y = offset.y / scale.scaleY + scroll.y - skeleton.columnHeaderHeightAndMarginTop;
  const viewportScale = [scale.scaleX, scale.scaleY] as const;
  const point = { x, y };
  const canvas = render.engine.getCanvasElement();
  /** @param client - Pointer after capture, relative to the page viewport. @returns The pane-specific sheet position. */
  const projectPointer: GridDrawingTarget["projectPointer"] = client => {
    const bounds = canvas.getBoundingClientRect();
    const offset = scene.getCoordRelativeToViewport(Vector2.FromArray([client.x - bounds.left, client.y - bounds.top]));
    const viewport = scene.findViewportByPosToScene(offset);
    if (!viewport || !sheetContentViewportKeys.some(key => key === viewport.viewportKey)) return;
    const scroll = scene.getViewportScrollXY(viewport);
    return { x: offset.x / scale.scaleX + scroll.x - skeleton.rowHeaderWidthAndMarginLeft,
      y: offset.y / scale.scaleY + scroll.y - skeleton.columnHeaderHeightAndMarginTop };
  };
  const focus = selected?.selection;
  const zoom = Math.max(...viewportScale, 0.1);
  const group = groupHandles && layer.selectedGroup(skeleton);
  if (group && group.editable) {
    const handle = drawingGroupHandle(group.frame, point, zoom);
    if (handle) return { drawing: group.first, skeleton, scale: viewportScale, point, projectPointer,
      placement: layer.geometry.placement(skeleton, group.first), groupHandle: { groupId: group.groupId, frame: group.frame, handle, point } };
  }
  if (selected && gridDrawingId(selected) && selected.anchor.sheetId === sheet.getSheetId()) {
    const placement = layer.geometry.placement(skeleton, selected);
    const handle = drawingHandle(selected, placement.frame, point, zoom, placement.shape);
    if (handle !== undefined) {
      const endpoint = handle === "connector-start" || handle === "connector-end";
      return { drawing: selected, skeleton, scale: viewportScale, point, projectPointer, handle, placement,
        ...(endpoint && { connections: layer.geometry.candidates(skeleton) }),
        ...(focus?.shapeId && { followed: layer.geometry.hasConnections(focus.shapeId) }) };
    }
  }
  const drawing = layer.hit(skeleton, x, y, zoom);
  return drawing ? { drawing, skeleton, scale: viewportScale, point, projectPointer, placement: layer.geometry.placement(skeleton, drawing),
    ...("shape" in drawing && { followed: layer.geometry.hasConnections(drawing.shape.id) }) } : null;
}
