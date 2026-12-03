import type { FUniver } from "@univerjs/core/facade";
import { projectGridSelection } from "./row-view/coordinates";
import { readGridSelection } from "./selection";
import type { UniverGridWorkbook, WorkbookGridOptions } from "./types";

/** @param api - Native worksheet hit events. @param grid - Mounted selection authority.
 * @param options - Workbench mount and selection tool. @param ready - Whether the canvas can receive input.
 * @returns Cleanup for the projection-local gesture binding. */
export function bindGridSelectionGesture(api: FUniver, grid: UniverGridWorkbook, options: WorkbookGridOptions,
  ready: () => boolean): (() => void) | undefined {
  const { parent, cellSelectionTool } = options;
  const owner = parent.ownerDocument, view = owner.defaultView;
  if (!cellSelectionTool || !view) return;
  let pointer: number | undefined;
  let finish: (() => void) | undefined;
  let frame = 0;

  /** Clears temporary global listeners after cancellation or projection replacement. */
  function cancel(): void {
    pointer = undefined;
    finish = undefined;
    if (frame) view!.cancelAnimationFrame(frame);
    frame = 0;
    owner.removeEventListener("pointerup", release, true);
    owner.removeEventListener("pointercancel", interrupt, true);
  }

  /** @param event - Pointer identity observed before native hit testing. */
  function press(event: PointerEvent): void {
    if (pointer !== undefined || frame) cancel();
    if (event.isPrimary && event.button === 0 && !event.ctrlKey && !event.metaKey && ready() && cellSelectionTool!.isActive()) {
      pointer = event.pointerId;
    }
  }

  /** @param event - Pointer cancellation anywhere within the owning document. */
  function interrupt(event: PointerEvent): void {
    if (pointer === event.pointerId) cancel();
  }

  /** @param event - Pointer release anywhere within the owning document. */
  function release(event: PointerEvent): void {
    if (pointer !== event.pointerId) return;
    const completed = finish;
    cancel();
    // Native selection and auto-scroll finish during the same pointer dispatch.
    if (completed) frame = view!.requestAnimationFrame(() => { frame = 0; completed(); });
  }

  const hit = api.addEvent(api.Event.CellPointerDown, ({ workbook, worksheet, row, column }) => {
    if (pointer === undefined || finish || workbook.getId() !== grid.getId() || !ready()) return;
    const complete = cellSelectionTool.begin();
    if (!complete) return;
    const sheetId = worksheet.getSheetId();
    finish = () => {
      if (!ready() || grid.getActiveSheet().getSheetId() !== sheetId) return;
      const selection = readGridSelection(grid.getActiveSheet());
      const { range } = selection;
      if (!selection.axis && range.startRow <= row && range.endRow >= row && range.startColumn <= column && range.endColumn >= column) {
        const source = projectGridSelection(options.filterView, selection, "source");
        if (source.ranges) options.onError(new Error("请选择连续的源单元格，或退出个人排序后操作。"));
        else complete(source);
      }
    };
    owner.addEventListener("pointerup", release, true);
    owner.addEventListener("pointercancel", interrupt, true);
  });
  parent.addEventListener("pointerdown", press, true);
  return () => { cancel(); hit.dispose(); parent.removeEventListener("pointerdown", press, true); };
}
