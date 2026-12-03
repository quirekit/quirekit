import { IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { Univer } from "@univerjs/core";
import type { WorkbookDimensionAxis, WorkbookRange } from "@quirekit/workbook";
import type { UniverGridWorkbook, WorkbookGridOptions } from "../../types";
import { readGridHeadingBoundary } from "./heading";
import { gridHeadingTargets } from "./targets";
import type { GridHeadingBoundary, GridResizeGesture } from "./types";
import { gridDimensionPixels, workbookSizeFromGrid } from "./units";

/** @param univer - Native renderer. @param grid - Current projected workbook.
 * @param options - Workbook edit entry point. @param digitWidth - Normal font digit width.
 * @param editable - Whether heading writes are currently available.
 * @param fit - Auto-fit interaction using the same heading hit.
 * @returns Disposes the input listeners and any transient resize graphics. */
export function bindGridHeadingGestures(univer: Univer, grid: UniverGridWorkbook, options: WorkbookGridOptions,
  digitWidth: number, editable: () => boolean, fit: (axis: WorkbookDimensionAxis, ranges: readonly WorkbookRange[], sheetId: string, revision: number) => void
): () => void {
  const { parent, workbook } = options;
  const browser = parent.ownerDocument.defaultView;
  if (!browser) return () => {};
  const renders = univer.__getInjector().get(IRenderManagerService);
  const guide = parent.ownerDocument.createElement("div");
  guide.dataset.workbookResizeGuide = "";
  guide.setAttribute("aria-hidden", "true");
  Object.assign(guide.style, { position: "absolute", pointerEvents: "none", zIndex: "4", top: "0", left: "0",
    background: "var(--qk-color-border-focus, #3766ce)" });
  let gesture: GridResizeGesture | undefined;
  let hover: GridHeadingBoundary | undefined;
  let frame: number | undefined;
  let current: number | undefined;
  let cursorCanvas: HTMLCanvasElement | undefined;

  /** @param boundary - Gesture or hover that owns the resize cursor. */
  function paintCursor(boundary?: GridHeadingBoundary): void {
    if (cursorCanvas && cursorCanvas !== boundary?.canvas && ["row-resize", "col-resize"].includes(cursorCanvas.style.cursor)) {
      cursorCanvas.style.cursor = "default";
    }
    cursorCanvas = boundary?.canvas;
    if (boundary) {
      const cursor = boundary.axis === "row" ? "row-resize" : "col-resize";
      if (boundary.canvas.style.cursor !== cursor) boundary.canvas.style.cursor = cursor;
    }
  }

  /** @param state - Captured geometry. @param position - Latest client coordinate. @returns Resolved workbook dimension. */
  function sizeAt(state: GridResizeGesture, position: number): number {
    const delta = (position - state.origin) / state.clientScale;
    return workbookSizeFromGrid(state.axis, state.pixels + delta, digitWidth);
  }

  /** Applies only the last pointer position and keeps worksheet content outside the preview path. */
  function schedule(): void {
    if (frame !== undefined) return;
    frame = browser!.requestAnimationFrame(() => {
      frame = undefined;
      const state = gesture;
      paintCursor(state ?? hover);
      if (!state || current === undefined || Math.abs(current - state.origin) < 3) { guide.remove(); return; }
      const pixels = gridDimensionPixels(state.axis, sizeAt(state, current), digitWidth);
      const edge = state.hostEdge + (pixels - state.pixels) * state.hostScale;
      const byRow = state.axis === "row";
      guide.style.transform = byRow ? `translateY(${edge}px)` : `translateX(${edge}px)`;
      if (!guide.isConnected) parent.append(guide);
    });
  }

  /** Clears the guide and all transient ownership before a native click or a new revision. */
  function clear(): void {
    const previous = gesture;
    gesture = undefined;
    hover = undefined;
    current = undefined;
    if (previous?.canvas.hasPointerCapture(previous.pointerId)) previous.canvas.releasePointerCapture(previous.pointerId);
    if (frame !== undefined) browser!.cancelAnimationFrame(frame);
    frame = undefined;
    paintCursor();
    guide.remove();
  }

  /** @param event - Heading pointer down before the grid handles selections. */
  function press(event: PointerEvent): void {
    if (gesture || event.button !== 0 || event.ctrlKey || event.pointerType === "touch" || !editable()) return;
    const hit = readGridHeadingBoundary(renders, grid, event);
    if (!hit) return;
    const { axis, canvas, edge, scale } = hit;
    const byRow = axis === "row";
    // Capture the same client-to-sheet scale for the guide and the final commit.
    const host = parent.getBoundingClientRect(), surface = canvas.getBoundingClientRect();
    const hostFactor = byRow ? host.height / parent.clientHeight : host.width / parent.clientWidth;
    const canvasFactor = byRow ? surface.height / canvas.clientHeight : surface.width / canvas.clientWidth;
    if (!(hostFactor > 0 && canvasFactor > 0)) return;
    const targets = gridHeadingTargets(grid.getActiveSheet(), axis, hit.index);
    try { canvas.setPointerCapture(event.pointerId); } catch { return; }
    gesture = { ...hit, pointerId: event.pointerId, targets, revision: workbook.revision,
      origin: byRow ? event.clientY : event.clientX, clientScale: scale * canvasFactor, hostScale: scale * canvasFactor / hostFactor,
      hostEdge: ((byRow ? surface.top - host.top : surface.left - host.left) + edge * canvasFactor) / hostFactor };
    guide.style.width = byRow ? "100%" : "1px";
    guide.style.height = byRow ? "1px" : "100%";
    event.preventDefault();
    event.stopPropagation();
  }

  /** @param event - Latest browser pointer movement. */
  function update(event: PointerEvent): void {
    if (gesture) {
      if (event.pointerId !== gesture.pointerId) return;
      event.preventDefault();
      event.stopPropagation();
      current = gesture.axis === "row" ? event.clientY : event.clientX;
      schedule();
      return;
    }
    const hit = event.buttons === 0 && editable() ? readGridHeadingBoundary(renders, grid, event) : undefined;
    if (hit || hover) { hover = hit; schedule(); }
  }

  /** @param event - Finishes the drag at the final client coordinate. */
  function finish(event: PointerEvent): void {
    const state = gesture;
    if (!state || event.pointerId !== state.pointerId) return;
    event.stopPropagation();
    clear();
    const sheetId = grid.getActiveSheet().getSheetId();
    if (!editable() || workbook.revision !== state.revision || state.targets[0]?.sheetId !== sheetId) return;
    const position = state.axis === "row" ? event.clientY : event.clientX;
    if (Math.abs(position - state.origin) < 3) return;
    const size = sizeAt(state, position);
    if (gridDimensionPixels(state.axis, size, digitWidth) === state.pixels) return;
    try {
      options.onEdit(state.targets.map(target => ({ name: "setWorksheetDimension", target, params: { axis: state.axis, size } })), state.revision);
    } catch (error) { options.onError(error); }
  }

  /** @param event - Explicit double-click to fit the heading or its selected neighbours. */
  function doubleClick(event: MouseEvent): void {
    if (!editable()) return;
    const hit = readGridHeadingBoundary(renders, grid, event);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    const sheet = grid.getActiveSheet();
    fit(hit.axis, gridHeadingTargets(sheet, hit.axis, hit.index), sheet.getSheetId(), workbook.revision);
  }

  /** @param event - A browser interruption of the captured pointer. */
  function lost(event: PointerEvent): void { if (event.pointerId === gesture?.pointerId) clear(); }
  /** Clears heading hover when the pointer leaves the worksheet. */
  function leave(): void { if (!gesture) clear(); }
  /** @param event - Cancellation from the keyboard. */
  function key(event: KeyboardEvent): void { if (gesture && event.key === "Escape") clear(); }

  parent.addEventListener("pointerdown", press, true);
  parent.addEventListener("pointermove", update, true);
  parent.addEventListener("pointerup", finish, true);
  parent.addEventListener("pointercancel", lost, true);
  parent.addEventListener("lostpointercapture", lost, true);
  parent.addEventListener("pointerleave", leave);
  parent.addEventListener("dblclick", doubleClick, true);
  parent.ownerDocument.addEventListener("keydown", key, true);
  browser.addEventListener("blur", clear);
  return () => {
    clear();
    parent.removeEventListener("pointerdown", press, true);
    parent.removeEventListener("pointermove", update, true);
    parent.removeEventListener("pointerup", finish, true);
    parent.removeEventListener("pointercancel", lost, true);
    parent.removeEventListener("lostpointercapture", lost, true);
    parent.removeEventListener("pointerleave", leave);
    parent.removeEventListener("dblclick", doubleClick, true);
    parent.ownerDocument.removeEventListener("keydown", key, true);
    browser.removeEventListener("blur", clear);
  };
}
