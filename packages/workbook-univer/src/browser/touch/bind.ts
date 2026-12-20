import type { GridMountContext } from "../mount/types";
import { createTouchZoom } from "./zoom";
import type { IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { WorkbookAddress } from "@quirekit/workbook";
import { sourceGridCell } from "../row-view/coordinates";
import type { UniverGridWorkbook, WorkbookGridCellAnchor, WorkbookGridSelection } from "../types";
import { createTouchHandles } from "./handles";
import { touchViewport } from "./viewport";

/** @param canvas - Native event target. @param event - Completed touch. @param menu - Whether a long press requested a menu. */
function activate(canvas: HTMLCanvasElement, event: PointerEvent, menu: boolean): void {
  const view = canvas.ownerDocument.defaultView!;
  const init = { bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY, pointerType: "mouse",
    pointerId: event.pointerId, isPrimary: true, button: menu ? 2 : 0 };
  // Delay native hit testing until the contact is known to be a tap. This keeps header, drawing,
  // checkbox and context-menu semantics in the same dispatch path as mouse input.
  canvas.dispatchEvent(new view.PointerEvent("pointerdown", { ...init, buttons: menu ? 2 : 1 }));
  canvas.dispatchEvent(new view.PointerEvent("pointerup", init));
  if (menu) canvas.dispatchEvent(new view.MouseEvent("contextmenu", init));
}

/** @param context - Mounted projection and host capabilities. @param renders - Canvas manager. @param workbook - Active worksheet.
 * @param ready - Whether native cells may receive input.
 * @param bounds - Current cell geometry. @param schedule - Frame-bounded overlay refresh.
 * @returns Touch handling for one projection, independent of mouse and pen input. */
export function bindGridTouch(context: GridMountContext, renders: IRenderManagerService, workbook: UniverGridWorkbook,
  ready: () => boolean, bounds: (cell: WorkbookAddress) => WorkbookGridCellAnchor | null, schedule: () => void) {
  const { options, univerAPI: api } = context;
  const { parent } = options;
  const zoom = options.onTouchZoom ? createTouchZoom(context, workbook, schedule) : undefined;
  let pinch: ReturnType<NonNullable<typeof zoom>["begin"]>;
  const view = parent.ownerDocument.defaultView!;
  let handles: ReturnType<typeof createTouchHandles> | undefined;
  let gesture: ReturnType<typeof begin>;
  let previous: { time: number; x: number; y: number; address: WorkbookAddress } | undefined;
  let hold = 0, frame = 0;

  /** Stops queued work when another finger, a new sheet or a device interruption takes over. */
  function cancel(): void {
    view.clearTimeout(hold);
    view.cancelAnimationFrame(frame);
    frame = hold = 0;
    gesture = undefined;
    pinch = undefined;
  }

  /** @param event - Finger landing on the grid surface. @returns A contact bound to the sheet that received it. */
  function begin(event: PointerEvent) {
    const viewport = touchViewport(renders, api, workbook);
    if (!viewport || viewport.canvas !== event.target) return;
    handles ??= createTouchHandles(parent, bounds);
    schedule();
    return { viewport, start: event, last: event, moving: false, menu: false, corner: handles.hit(event) };
  }

  /** @param event - Native or synthesized press inside the grid. */
  function press(event: PointerEvent): void {
    if (event.pointerType !== "touch") {
      if (event.isTrusted && handles) { handles.dispose(); handles = undefined; previous = undefined; }
      return;
    }
    const first = gesture?.last;
    cancel();
    if (!ready()) return;
    if (!event.isPrimary) {
      previous = undefined;
      if (first) pinch = zoom?.begin(first, event);
      event.stopImmediatePropagation();
      return;
    }
    gesture = begin(event);
    if (!gesture) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (options.onContextMenu && !options.cellSelectionTool?.isActive()) hold = view.setTimeout(() => {
      if (!gesture || !ready() || workbook.getActiveSheet().getSheetId() !== gesture.viewport.sheetId) return;
      gesture.menu = true;
      previous = undefined;
      activate(gesture.viewport.canvas, event, true);
    }, 520);
  }

  /** Applies only the latest movement in each frame, relative to the original sheet position. */
  function update(): void {
    frame = 0;
    if (pinch) { pinch.update(); return; }
    if (!gesture || !ready() || workbook.getActiveSheet().getSheetId() !== gesture.viewport.sheetId) return;
    const { viewport, corner, start, last } = gesture;
    if (corner) viewport.extend(corner === "start", last.clientX, last.clientY);
    else viewport.pan(last.clientX - start.clientX, last.clientY - start.clientY);
    schedule();
  }

  /** @param event - Captured touch motion. */
  function move(event: PointerEvent): void {
    if (event.pointerType !== "touch") return;
    if (pinch) {
      pinch.move(event);
      if (!frame) frame = view.requestAnimationFrame(update);
      event.stopImmediatePropagation();
      return;
    }
    if (!gesture || gesture.start.pointerId !== event.pointerId) return;
    event.stopImmediatePropagation();
    if (gesture.menu) return;
    const { start } = gesture;
    if (!gesture.moving && Math.hypot(start.clientX - event.clientX, start.clientY - event.clientY) < 7) return;
    view.clearTimeout(hold);
    previous = undefined;
    gesture.moving = true;
    gesture.last = event;
    if (!frame) frame = view.requestAnimationFrame(update);
  }

  /** @param event - Tap or final drag position. */
  function finish(event: PointerEvent): void {
    if (event.pointerType !== "touch") return;
    if (pinch) {
      if (frame) pinch.update();
      cancel();
      event.stopImmediatePropagation();
      return;
    }
    if (!gesture || gesture.start.pointerId !== event.pointerId) return;
    event.stopImmediatePropagation();
    const { viewport, moving, menu } = gesture;
    if (frame) { view.cancelAnimationFrame(frame); update(); }
    cancel();
    if (moving || menu || !ready() || workbook.getActiveSheet().getSheetId() !== viewport.sheetId) return;
    const { clientX: x, clientY: y, timeStamp: time } = event;
    const hit = viewport.cell(x, y);
    const address = hit && sourceGridCell(options, { sheetId: viewport.sheetId, row: hit.startRow, column: hit.startColumn });
    const last = previous;
    previous = undefined;
    if (address && last && time - last.time < 350 && Math.hypot(last.x - x, last.y - y) < 16
      && last.address.sheetId === address.sheetId && last.address.row === address.row && last.address.column === address.column
      && viewport.initial.cell.row === hit?.startRow && viewport.initial.cell.column === hit?.startColumn) {
      if (options.workbook.isEditable() && !options.onCellDoubleClick?.(address) && options.canEditCell?.(address) !== false) {
        options.onTouchEdit?.(address);
      }
      return;
    }
    if (address && !options.cellSelectionTool?.isActive()) previous = { time, x, y, address };
    activate(viewport.canvas, event, false);
    // A tap selects only. Keep the invisible native text proxy from owning a phone keyboard.
    const focused = parent.ownerDocument.activeElement;
    if (focused instanceof view.HTMLElement && focused.isContentEditable && parent.contains(focused)) parent.focus({ preventScroll: true });
  }

  /** @param event - Suppress the platform callout while the grid owns a long press. */
  function preventCallout(event: MouseEvent): void { if (gesture && event.isTrusted) event.preventDefault(); }

  parent.addEventListener("pointerdown", press, true);
  parent.addEventListener("pointermove", move, true);
  parent.addEventListener("pointerup", finish, true);
  parent.addEventListener("pointercancel", cancel, true);
  parent.addEventListener("contextmenu", preventCallout, true);
  return {
    /** @param selection - Current native range. @param resized - Whether the available space changed. */
    update(selection?: WorkbookGridSelection, resized = false): void {
      // Only a resized draft follows its cell. Browsing may leave the selection off-screen.
      if (selection && resized && options.isTouchEditing?.()) {
        const viewport = touchViewport(renders, api, workbook);
        if (viewport?.reveal(parent)) schedule();
      }
      handles?.update(selection);
      if (selection) zoom?.sync();
    },
    /** Removes the gesture and overlay from the retiring projection. */
    dispose(): void {
      cancel();
      handles?.dispose();
      parent.removeEventListener("pointerdown", press, true);
      parent.removeEventListener("pointermove", move, true);
      parent.removeEventListener("pointerup", finish, true);
      parent.removeEventListener("pointercancel", cancel, true);
      parent.removeEventListener("contextmenu", preventCallout, true);
    }
  };
}
