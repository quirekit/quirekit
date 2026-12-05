import type { IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { UniverGridWorkbook, WorkbookGridObject, WorkbookGridOptions } from "../../../types";
import type { WorkbookDrawings } from "../layer";
import { hitGridDrawingTarget } from "./target";

/** @param renders - Worksheet canvas owner. @param workbook - Native selection facade.
 * @param layer - Shared hit regions. @param options - Context menu host.
 * @param selected - Current selection. @param select - Sets a new single object focus.
 * @returns Listener cleanup, when a host menu is available. */
export function bindGridDrawingMenu(renders: IRenderManagerService, workbook: UniverGridWorkbook, layer: WorkbookDrawings,
  { parent, onDrawingContextMenu }: WorkbookGridOptions, selected: () => readonly WorkbookGridObject[],
  select: (drawings: readonly WorkbookGridObject[]) => void): (() => void) | undefined {
  if (!onDrawingContextMenu) return;
  /** @param event - Native secondary click in the grid canvas. */
  function context(event: MouseEvent): void {
    if (workbook.isCellEditing()) return;
    const hit = hitGridDrawingTarget(renders, workbook, layer, event);
    if (!hit?.drawing.selection) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!selected().includes(hit.drawing)) select([hit.drawing]);
    onDrawingContextMenu!({ x: event.clientX, y: event.clientY });
  }
  /** @param event - Keyboard context menu request with an active drawing focus. */
  function key(event: KeyboardEvent): void {
    if (event.isComposing || !selected().length || event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const bounds = parent.getBoundingClientRect();
    onDrawingContextMenu!({ x: bounds.left + 42, y: bounds.top + 26 });
  }
  parent.addEventListener("contextmenu", context, true);
  parent.addEventListener("keydown", key, true);
  return () => {
    parent.removeEventListener("contextmenu", context, true);
    parent.removeEventListener("keydown", key, true);
  };
}
