import type { IDisposable, Univer } from "@univerjs/core";
import { IRenderManagerService } from "@univerjs/preset-sheets-core";
import { workbookDrawingAnchorRange } from "@quirekit/workbook";
import type { UniverGridWorkbook, WorkbookGridObject, WorkbookGridOptions } from "../../../types";
import { bindDrawingGesture } from "../gesture";
import { gridDrawingBatchRestriction, prepareGridDrawingGroup } from "../group";
import type { WorkbookDrawings } from "../layer";
import { gridDrawingId } from "./identity";
import { bindGridDrawingMenu } from "./menu";
import { hitGridDrawingTarget } from "./target";

/** @param sheet - Active sheet. @param drawing - Object whose local bindings are visible here.
 * @param highlights - Native marks owned by this object focus. */
function markSources(sheet: ReturnType<UniverGridWorkbook["getActiveSheet"]>, drawing: WorkbookGridObject, highlights: IDisposable[]): void {
  const rows = sheet.getMaxRows(), columns = sheet.getMaxColumns();
  for (const role of ["categories", "x-values", "values"] as const) {
    const ranges = (drawing.selection?.sources ?? []).flatMap(source => {
      const { sheetId, startRow, startColumn, endRow, endColumn } = source.range;
      if (role !== source.role || sheetId !== sheet.getSheetId() || startRow >= rows || startColumn >= columns) return [];
      return [sheet.getRange(startRow, startColumn, Math.min(endRow + 1, rows) - startRow, Math.min(endColumn + 1, columns) - startColumn)];
    });
    if (!ranges.length) continue;
    const stroke = role === "values" ? "#557B39" : "#4265C2";
    const fill = role === "values" ? "rgba(85, 123, 57, 0.12)" : "rgba(66, 101, 194, 0.12)";
    highlights.push(sheet.highlightRanges(ranges, { fill, stroke, strokeWidth: 1.5, widgets: {} }));
  }
}

/** @param univer - Active render unit owner. @param workbook - Mounted native grid.
 * @param layer - Shared geometry for painting and hit testing. @param options - Host callbacks and event root.
 * @param restoreCell - Publishes native cell selection when drawing focus ends.
 * @returns Local drawing selection and its commands for the mounted worksheet. */
export function bindDrawingSelection(univer: Univer, workbook: UniverGridWorkbook, layer: WorkbookDrawings, options: WorkbookGridOptions, restoreCell: () => void) {
  const { parent, onDrawingSelection } = options;
  const renders = univer.__getInjector().get(IRenderManagerService);
  let selected: readonly WorkbookGridObject[] = [];
  const marks: IDisposable[] = [];
  let consumedPress = false;
  const gesture = bindDrawingGesture(options, bounds => layer.preview(bounds));

  /** Removes only the highlights created for the current drawing. */
  function clearMarks(): void { for (const mark of marks.splice(0)) mark.dispose(); }

  /** Restores native cell focus. The caller publishes its next selection. */
  function clear(): void {
    if (!selected.length) return;
    gesture.cancel();
    selected = [];
    clearMarks();
    layer.select(selected);
    workbook.enableSelection().showSelection();
  }

  /** @param drawings - Focusable objects in the order they were selected. */
  function select(drawings: readonly WorkbookGridObject[]): void {
    const groups = new Set<string>();
    drawings = drawings.flatMap(drawing => {
      const id = drawing.selection?.group?.id;
      if (!id) return [drawing];
      if (groups.has(id)) return [];
      groups.add(id);
      return layer.selectionUnit(drawing);
    });
    if (drawings.length === selected.length && drawings.every((drawing, index) => drawing === selected[index])) return;
    if (!drawings.length) { clear(); restoreCell(); return; }
    gesture.cancel();
    if (!selected.length) workbook.disableSelection();
    clearMarks();
    selected = drawings;
    layer.select(selected);
    const first = selected[0]!;
    const group = first.selection?.group;
    if (selected.length === 1 && !group) {
      try { markSources(workbook.getActiveSheet(), first, marks); }
      catch (error) { options.onError(error); }
      onDrawingSelection?.(first.selection!);
    } else {
      const singleGroup = group && selected.every(drawing => drawing.selection?.group?.id === group.id) ? group : undefined;
      onDrawingSelection?.({ sheetId: first.anchor.sheetId, label: singleGroup?.name ?? "", group: singleGroup, sources: [],
        members: selected.map(drawing => drawing.selection!) });
    }
  }

  /** @param resources - Current projection after a committed object or data edit. */
  function refresh(resources: readonly WorkbookGridObject[]): void {
    if (!selected.length) return;
    const live = new Set(resources);
    select(selected.flatMap(drawing => {
      if (live.has(drawing)) return [drawing];
      const id = gridDrawingId(drawing);
      const same = id && layer.drawing(id);
      return same ? [same] : [];
    }));
  }

  /** Removes the entire focus through one workbook candidate. */
  function remove(): void {
    if (!selected.length || !options.workbook.isEditable()) return;
    const blocked = gridDrawingBatchRestriction(selected);
    if (blocked) { options.onError(new Error(blocked)); return; }
    options.onEdit(selected.map(drawing => {
      const name = "shape" in drawing ? "deleteFloatingShape" : "picture" in drawing ? "deleteFloatingPicture" : "deleteChart";
      return { name, target: workbookDrawingAnchorRange(drawing.anchor), params: { id: gridDrawingId(drawing)! } };
    }), options.workbook.revision);
  }

  /** @param event - Initial press before the native grid starts cell selection. */
  function pointer(event: PointerEvent): void {
    consumedPress = false;
    const secondary = event.button === 2 || event.button === 0 && event.ctrlKey;
    if (event.button !== 0 && !secondary || !event.isPrimary || workbook.isCellEditing()) return;
    const editable = options.workbook.isEditable();
    const single = selected.length === 1 && !selected[0]?.selection?.group ? selected[0] : undefined;
    const hit = hitGridDrawingTarget(renders, workbook, layer, event, editable ? single : undefined, editable && !secondary && !event.shiftKey);
    if (hit === undefined) return;
    if (!hit?.drawing.selection) {
      if (selected.length) {
        clear();
        // A same-cell click may emit no native selection event.
        queueMicrotask(restoreCell);
      }
      return;
    }
    if (secondary) return;
    consumedPress = true;
    event.preventDefault();
    event.stopPropagation();
    parent.focus({ preventScroll: true });
    const { drawing, skeleton } = hit;
    const alreadySelected = selected.includes(drawing);
    if (event.shiftKey) {
      const unit = new Set(layer.selectionUnit(drawing));
      select(alreadySelected ? selected.filter(item => !unit.has(item)) : [...selected, drawing]);
      return;
    }
    if (!alreadySelected) select([drawing]);
    if (!editable) return;
    const group = selected.length > 1 || drawing.selection?.group
      ? prepareGridDrawingGroup(selected, member => layer.geometry.placement(skeleton, member), Boolean(hit.groupHandle)) : undefined;
    gesture.start(event, hit, group);
  }

  /** @param event - Native click synthesized after a drawing press. */
  function click(event: MouseEvent): void {
    const canvas = renders.getRenderUnitById(workbook.getId())?.engine.getCanvasElement();
    if (!consumedPress || event.target !== canvas) return;
    event.stopPropagation();
    const id = selected.length === 1 && !selected[0]?.selection?.group ? selected[0]?.selection?.shapeId : undefined;
    if (event.type === "dblclick" && id && options.workbook.isEditable()) options.onShapeEdit?.(id);
  }

  /** @param event - Key input while the grid owns drawing focus. */
  function key(event: KeyboardEvent): void {
    if (!selected.length || event.isComposing) return;
    const id = selected.length === 1 && !selected[0]?.selection?.group ? selected[0]?.selection?.shapeId : undefined;
    if (id && options.onShapeEdit && (event.key === "Enter" || event.key === "F2") && options.workbook.isEditable()) {
      event.preventDefault();
      event.stopPropagation();
      options.onShapeEdit(id);
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      event.stopPropagation();
      remove();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      clear();
      restoreCell();
    }
  }

  parent.addEventListener("pointerdown", pointer, true);
  parent.addEventListener("click", click, true);
  parent.addEventListener("dblclick", click, true);
  parent.addEventListener("keydown", key, true);
  const releaseMenu = bindGridDrawingMenu(renders, workbook, layer, options, () => selected, select);
  return {
    /** @returns Focused resources in selection order. */
    get selected() { return selected; },
    /** @returns Selection at the published geometry, after ending any drag preview. */
    capture() { gesture.cancel(); return selected; },
    clear, select, refresh, remove,
    /** Releases object focus and input handlers. */
    dispose() {
      parent.removeEventListener("pointerdown", pointer, true);
      parent.removeEventListener("click", click, true);
      parent.removeEventListener("dblclick", click, true);
      parent.removeEventListener("keydown", key, true);
      releaseMenu?.();
      clear();
      gesture.dispose();
    }
  };
}
