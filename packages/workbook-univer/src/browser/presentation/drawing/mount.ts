import { LifecycleService, LifecycleStages, type IDisposable, type Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { filter, take } from "rxjs";
import type { UniverGridWorkbook, WorkbookGridObject, WorkbookGridOptions } from "../../types";
import { WorkbookDrawings } from "./layer";
import { bindDrawingSelection } from "./selection";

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
    /** @returns Focused drawing, if any. */
    get selected() { return focus?.selected; },
    /** @param id - Workbook object identity. @returns The corresponding resource if installed. */
    drawing: (id: string) => layer.drawing(id),
    /** @param drawing - Object being selected after creation or navigation. */
    select(drawing: WorkbookGridObject) { focus?.select(drawing); },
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
