import type { FUniver } from "@univerjs/core/facade";
import { projectGridSelection } from "../row-view/coordinates";
import { readGridSelection, replayGridSelection } from "../selection";
import type { UniverGridWorkbook, WorkbookGridCellAnchor, WorkbookGridOptions } from "../types";
import { defaultWorkbookDimensions, type WorkbookAddress } from "@quirekit/workbook";
import { gridContextSelection } from "./target";
import type { WorkbookGridContextGesture, WorkbookGridContextHit } from "./types";

/**
 * @param api - Native worksheet hit events.
 * @param grid - Currently mounted workbook projection.
 * @param options - Workbench mount and context menu callback.
 * @param ready - Whether the grid is ready to open a menu.
 * @param bounds - Active cell's clipped position for keyboard activation.
 * @returns Releases the projection-local input listeners.
 */
export function bindGridContextMenu(api: FUniver, grid: UniverGridWorkbook, options: WorkbookGridOptions, ready: () => boolean,
  bounds?: (cell: WorkbookAddress) => WorkbookGridCellAnchor | null) {
  const { parent, onContextMenu } = options;
  if (!onContextMenu) return;
  let gesture: WorkbookGridContextGesture | undefined;
  let editing = false;

  /** @param x - Popup point in CSS pixels. @param y - Popup point in CSS pixels. */
  function request(x: number, y: number): void {
    const sheet = grid.getActiveSheet();
    const selection = projectGridSelection(options.filterView, readGridSelection(sheet), "source");
    const { axis, cell } = selection;
    const axisSize = axis ? options.workbook.readAxisDimension(cell.sheetId, axis, cell[axis]).size ?? defaultWorkbookDimensions[axis] : undefined;
    onContextMenu!({ selection, x, y, axisSize });
  }

  /** @param cell - Captured active column heading. @param x - Menu's viewport x. @param y - Menu's viewport y. */
  function openColumn(cell: WorkbookAddress, x: number, y: number): void {
    if (!ready() || editing || options.cellSelectionTool?.isActive()) return;
    const sheet = grid.getActiveSheet();
    const current = readGridSelection(sheet);
    if (current.cell.sheetId !== cell.sheetId || current.cell.column !== cell.column) return;
    const selection = gridContextSelection({ kind: "column", sheetId: cell.sheetId, column: cell.column }, current,
      sheet.getMaxRows(), sheet.getMaxColumns());
    replayGridSelection(api, grid.getId(), sheet, selection);
    request(x, y);
  }

  /** @param event - Event before the renderer changes its selection. */
  function press(event: PointerEvent): void {
    gesture = undefined;
    if (!ready() || editing || event.button !== 2 && !(event.button === 0 && event.ctrlKey)) return;
    gesture = { previous: readGridSelection(grid.getActiveSheet()), x: event.clientX, y: event.clientY };
  }

  /** @param hit - Sheet coordinates from the same pointer dispatch. */
  function capture(hit: WorkbookGridContextHit): void { if (gesture) gesture.hit = hit; }

  /** @param event - Browser context trigger with viewport-space position. */
  function open(event: MouseEvent): void {
    const captured = gesture;
    gesture = undefined;
    if (!ready() || editing || !captured?.hit || Math.abs(captured.x - event.clientX) > 2 || Math.abs(captured.y - event.clientY) > 2) return;
    const sheet = grid.getActiveSheet();
    if (captured.hit.sheetId !== sheet.getSheetId()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const selection = gridContextSelection(captured.hit, captured.previous, sheet.getMaxRows(), sheet.getMaxColumns());
    replayGridSelection(api, grid.getId(), sheet, selection);
    request(event.clientX, event.clientY);
  }

  /** @param event - Context key from the grid, independent of pointer focus. */
  function key(event: KeyboardEvent): void {
    if (!ready() || editing || event.isComposing || event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const selection = readGridSelection(grid.getActiveSheet());
    const rect = parent.getBoundingClientRect();
    const cell = bounds?.(selection.cell);
    request(rect.left + (cell?.left ?? 12), rect.top + (cell?.bottom ?? 12));
  }

  const listeners = [
    api.addEvent(api.Event.CellPointerDown, ({ worksheet, row, column }) => capture({ kind: "cell", sheetId: worksheet.getSheetId(), row, column })),
    api.addEvent(api.Event.RowHeaderPointerDown, ({ worksheet, row }) => capture({ kind: "row", sheetId: worksheet.getSheetId(), row })),
    api.addEvent(api.Event.ColumnHeaderPointerDown, ({ worksheet, column }) => capture({ kind: "column", sheetId: worksheet.getSheetId(), column })),
    api.addEvent(api.Event.SheetEditStarted, () => { editing = true; }),
    api.addEvent(api.Event.SheetEditEnded, () => { editing = false; })
  ];
  parent.addEventListener("pointerdown", press, true);
  parent.addEventListener("contextmenu", open, true);
  parent.addEventListener("keydown", key, true);
  return { openColumn,
    /** Releases events and pending pointer ownership when the grid unmounts. */
    dispose(): void {
      for (const listener of listeners) listener.dispose();
      parent.removeEventListener("pointerdown", press, true);
      parent.removeEventListener("contextmenu", open, true);
      parent.removeEventListener("keydown", key, true);
    }
  };
}
