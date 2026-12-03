import type { IDisposable, Univer } from "@univerjs/core";
import { IRenderManagerService, sheetContentViewportKeys, Vector2 } from "@univerjs/preset-sheets-core";
import { workbookDrawingAnchorRange } from "@quirekit/workbook";
import type { UniverGridWorkbook, WorkbookGridObject, WorkbookGridOptions } from "../../types";
import { drawingHandle } from "./handles";
import { bindDrawingGesture } from "./gesture";
import type { WorkbookDrawings } from "./layer";

import type { GridDrawingTarget } from "./types";

/** @param sheet - Active sheet. @param drawing - Object whose local bindings are visible here.
 * @param highlights - Native marks owned by this object focus. */
function markSources(sheet: ReturnType<UniverGridWorkbook["getActiveSheet"]>, drawing: WorkbookGridObject, highlights: IDisposable[]): void {
  const rows = sheet.getMaxRows(), columns = sheet.getMaxColumns();
  for (const role of ["categories", "values"] as const) {
    const ranges = (drawing.selection?.sources ?? []).flatMap(source => {
      const { sheetId, startRow, startColumn, endRow, endColumn } = source.range;
      if (role !== source.role || sheetId !== sheet.getSheetId() || startRow >= rows || startColumn >= columns) return [];
      return [sheet.getRange(startRow, startColumn, Math.min(endRow + 1, rows) - startRow, Math.min(endColumn + 1, columns) - startColumn)];
    });
    if (!ranges.length) continue;
    const stroke = role === "categories" ? "#4265C2" : "#557B39";
    const fill = role === "categories" ? "rgba(66, 101, 194, 0.12)" : "rgba(85, 123, 57, 0.12)";
    highlights.push(sheet.highlightRanges(ranges, { fill, stroke, strokeWidth: 1.5, widgets: {} }));
  }
}

/**
 * Gives painted drawings priority over cell hit testing and temporarily transfers grid focus.
 * @param univer - Active render unit owner.
 * @param workbook - Grid projection with native selection APIs.
 * @param layer - Shared geometry for painting and hit testing.
 * @param options - Workbench callbacks and event root.
 * @param restoreCell - Publishes the native cell selection after object focus ends.
 * @returns Object focus controller owned by the mounted grid.
 */
export function bindDrawingSelection(univer: Univer, workbook: UniverGridWorkbook, layer: WorkbookDrawings, options: WorkbookGridOptions, restoreCell: () => void) {
  const { parent, onDrawingSelection } = options;
  const renders = univer.__getInjector().get(IRenderManagerService);
  let selected: WorkbookGridObject | undefined;
  let marks: IDisposable[] = [];
  let consumedPress = false;
  const gesture = bindDrawingGesture(options, bounds => layer.preview(bounds));

  /** Removes only the highlights created for this drawing. */
  function clearMarks(): void {
    for (const mark of marks) mark.dispose();
    marks = [];
  }

  /** Restores the retained native cell focus. The caller publishes the next selection. */
  function clear(): void {
    if (!selected) return;
    gesture.cancel();
    selected = undefined;
    clearMarks();
    layer.select(null);
    workbook.enableSelection().showSelection();
  }

  /** @param drawing - A current, selectable chart or imported drawing. */
  function select(drawing: WorkbookGridObject): void {
    if (selected === drawing || !drawing.selection) return;
    if (!selected) workbook.disableSelection();
    clearMarks();
    selected = drawing;
    layer.select(drawing);
    try { markSources(workbook.getActiveSheet(), drawing, marks); }
    catch (error) { options.onError(error); }
    onDrawingSelection?.(drawing.selection);
  }

  /** @param resources - Current projection after a committed object or data change. */
  function refresh(resources: readonly WorkbookGridObject[]): void {
    if (!selected || resources.includes(selected)) return;
    const { selection: focus } = selected;
    const id = focus?.chartId ?? focus?.pictureId ?? focus?.shapeId;
    const replacement = id && layer.drawing(id);
    if (replacement) { gesture.cancel(); select(replacement); }
    else { clear(); restoreCell(); }
  }

  /** @param event - Pointer on the native sheet.
   * @returns A painted object, null for cells or headers, or undefined for other controls. */
  function targetAt(event: PointerEvent): GridDrawingTarget | null | undefined {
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
    if (selected && (focus?.chartId || focus?.pictureId || focus?.shapeId) && selected.anchor.sheetId === sheet.getSheetId() && options.workbook.isEditable()) {
      const placement = layer.geometry.placement(skeleton, selected);
      const handle = drawingHandle(selected, placement.frame, point, Math.max(...viewportScale, 0.1), placement.shape);
      if (handle !== undefined) {
        const endpoint = handle === "connector-start" || handle === "connector-end";
        return { drawing: selected, skeleton, scale: viewportScale, point, projectPointer, handle, placement,
          ...(endpoint && { connections: layer.geometry.candidates(skeleton) }),
          ...(focus.shapeId && { followed: layer.geometry.hasConnections(focus.shapeId) }) };
      }
    }
    const drawing = layer.hit(skeleton, x, y, Math.max(...viewportScale, 0.1));
    return drawing ? { drawing, skeleton, scale: viewportScale, point, projectPointer, placement: layer.geometry.placement(skeleton, drawing),
      ...("shape" in drawing && { followed: layer.geometry.hasConnections(drawing.shape.id) }) } : null;
  }

  /** @param event - Initial press before the native grid starts cell selection. */
  function pointer(event: PointerEvent): void {
    consumedPress = false;
    if (event.button !== 0 || !event.isPrimary || workbook.isCellEditing()) return;
    const hit = targetAt(event);
    if (hit === undefined) return;
    if (!hit?.drawing.selection) {
      if (selected) {
        clear();
        // Same-cell clicks need a refresh even when the native model emits no selection event.
        queueMicrotask(restoreCell);
      }
      return;
    }
    consumedPress = true;
    event.preventDefault();
    event.stopPropagation();
    parent.focus({ preventScroll: true });
    select(hit.drawing);
    gesture.start(event, hit);
  }

  /** @param event - Native click synthesized after a drawing press. */
  function click(event: MouseEvent): void {
    const canvas = renders.getRenderUnitById(workbook.getId())?.engine.getCanvasElement();
    if (!consumedPress || event.target !== canvas) return;
    event.stopPropagation();
    const id = selected?.selection?.shapeId;
    if (event.type === "dblclick" && id && options.workbook.isEditable()) options.onShapeEdit?.(id);
  }

  /** @param event - Focused workbench key input. */
  function key(event: KeyboardEvent): void {
    if (!selected) return;
    const { selection: focus } = selected;
    const id = focus?.chartId ?? focus?.pictureId ?? focus?.shapeId;
    if (focus?.shapeId && options.onShapeEdit && (event.key === "Enter" || event.key === "F2") && !event.isComposing && options.workbook.isEditable()) {
      event.preventDefault();
      event.stopPropagation();
      options.onShapeEdit(focus.shapeId);
      return;
    }
    if (id && (event.key === "Delete" || event.key === "Backspace") && !event.isComposing && options.workbook.isEditable()) {
      event.preventDefault();
      event.stopPropagation();
      const name = focus?.shapeId ? "deleteFloatingShape" : focus?.pictureId ? "deleteFloatingPicture" : "deleteChart";
      options.onEdit([{ name, target: workbookDrawingAnchorRange(selected.anchor), params: { id } }], options.workbook.revision);
      return;
    }
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    clear();
    restoreCell();
  }

  parent.addEventListener("pointerdown", pointer, true);
  parent.addEventListener("click", click, true);
  parent.addEventListener("dblclick", click, true);
  parent.addEventListener("keydown", key, true);
  return {
    /** @returns Current focused drawing. */
    get selected() { return selected; },
    clear, select, refresh,
    /** Releases object focus and input handlers. */
    dispose() {
      parent.removeEventListener("pointerdown", pointer, true);
      parent.removeEventListener("click", click, true);
      parent.removeEventListener("dblclick", click, true);
      parent.removeEventListener("keydown", key, true);
      clear();
      gesture.dispose();
    }
  };
}
