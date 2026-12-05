import { LifecycleService, LifecycleStages, type IDisposable, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { workbookFixedPictureAnchor } from "@quirekit/workbook";
import { filter, take } from "rxjs";
import type { UniverGridWorkbook, WorkbookGridObject, WorkbookGridOptions } from "../../types";
import { captureGridDrawingClipboard } from "./clipboard";
import { drawingAnchor } from "./geometry";
import { gridDrawingTransformCommand, prepareGridDrawingGroup, projectGridDrawingTransform } from "./group";
import { WorkbookDrawings } from "./layer";
import { bindDrawingSelection } from "./selection/controller";
import { gridDrawingId } from "./selection/identity";

/** @param univer - Mounted spreadsheet runtime. @param api - Public render extension API.
 * @param workbook - Rendered workbook. @param options - Its host and drawings.
 * @param restoreCell - Publish cell focus again after leaving a drawing.
 * @returns Drawing focus and cleanup for this workbook. */
export function mountGridDrawings(univer: Univer, api: FUniver, workbook: UniverGridWorkbook, options: WorkbookGridOptions, restoreCell: () => void) {
  const layer = new WorkbookDrawings(options);
  let registration: IDisposable | undefined;
  const lifecycle = univer.__getInjector().get(LifecycleService);
  const subscription = lifecycle.lifecycle$.pipe(filter(stage => stage >= LifecycleStages.Rendered), take(1)).subscribe(() => {
    registration = api.registerSheetMainExtension(workbook.getId(), layer);
    layer.parent?.makeDirty(true);
  });
  const focus = options.onDrawingSelection ? bindDrawingSelection(univer, workbook, layer, options, restoreCell) : undefined;
  return {
    /** @returns The first selected drawing, if any. */
    get selected() { return focus?.selected[0]; },
    /** @returns Managed identities to restore after replacing the projection. */
    get selectedIds() { return focus?.selected.map(gridDrawingId).filter(id => id !== undefined) ?? []; },
    /** @param id - Workbook object identity. @returns The corresponding resource if installed. */
    drawing: (id: string) => layer.drawing(id),
    /** @param id - Selected picture. @param resizeWithCells - Desired placement mode.
     * @returns Placement at the same visible position and size using the live grid geometry. */
    pictureAnchor(id: string, resizeWithCells: boolean) {
      const drawing = layer.drawing(id), skeleton = workbook.getActiveSheet().getSkeleton();
      if (!drawing || !("picture" in drawing) || !skeleton || skeleton.worksheet.getSheetId() !== drawing.anchor.sheetId) return;
      const { frame: { rect } } = layer.geometry.placement(skeleton, drawing);
      if (!resizeWithCells) return workbookFixedPictureAnchor(drawing.anchor, rect);
      return { ...drawing.anchor, to: drawingAnchor(skeleton, rect).to };
    },
    /** @param id - Selected group. @param rotation - Relative clockwise angle. @returns Whether the current grid handled this action. */
    rotateDrawingGroup(id: string, rotation: number): boolean {
      const skeleton = workbook.getActiveSheet().getSkeleton();
      const selected = skeleton && layer.selectedGroup(skeleton);
      if (!skeleton || !selected || selected.groupId !== id) return false;
      if (!selected.editable || rotation % 360 === 0) return true;
      const revision = options.workbook.revision;
      const group = prepareGridDrawingGroup(layer.selectionUnit(selected.first), drawing => layer.geometry.placement(skeleton, drawing), true);
      const next = typeof group === "string" ? null : projectGridDrawingTransform(group, selected.frame, skeleton, rotation);
      if (next?.members) options.onEdit([gridDrawingTransformCommand(id, skeleton, next.members)], revision);
      else options.onError(new Error(typeof group === "string" ? group : "变换后的绘图超出工作表，请先移动组合或减小缩放比例。"));
      return true;
    },
    /** @param drawings - Objects being selected after creation or navigation. */
    select(drawings: readonly WorkbookGridObject[]) { focus?.select(drawings); },
    /** @param sheetId - Current worksheet. @returns Whether object focus was assigned. */
    selectAll(sheetId: string): boolean {
      const drawings = layer.selectable(sheetId);
      if (!focus || !drawings.length) return false;
      focus.select(drawings);
      return true;
    },
    /** Removes the complete selection in the current workbook. */
    removeSelected() { focus?.remove(); },
    /** @returns Clipboard data captured before changing the owner worksheet. */
    captureSelected() {
      return focus && captureGridDrawingClipboard(focus.capture(), workbook, layer, options.workbook);
    },
    /** @param ids - Source objects waiting to be moved by paste. */
    markCut(ids: readonly string[]) { layer.markCut(ids); },
    /** @param drawings - Drawing resources in the published revision. */
    replace(drawings: readonly WorkbookGridObject[]) {
      layer.replace(drawings);
      focus?.refresh(drawings);
    },
    /** Clears drawing focus as the host selects a worksheet or range. */
    clear() { focus?.clear(); },
    /** Tears down input and rendering in workbook lifetime order. */
    dispose() {
      focus?.dispose();
      subscription.unsubscribe();
      registration?.dispose();
      layer.dispose();
    }
  };
}
