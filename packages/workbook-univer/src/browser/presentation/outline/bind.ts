import type { Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { UniverGridWorkbook, WorkbookGridOptions } from "../../types";
import { indexGridOutline, projectGridOutlineAxis } from "./geometry";

/** @param univer - Runtime hosting heading panes. @param api - Viewport event source.
 * @param grid - Active worksheet projection. @param options - Workbench mounting and observer hooks.
 * @param surface - Inner canvas host whose bounds exclude outline controls.
 * @param ready - Whether the native render has mounted. @returns Outline lifecycle and worksheet navigation hooks. */
export function bindGridOutline(univer: Univer, api: FUniver, grid: UniverGridWorkbook, options: WorkbookGridOptions,
  surface: HTMLElement, ready: () => boolean) {
  const { parent, workbook, onOutlineProjection } = options;
  const owner = parent.ownerDocument.defaultView;
  if (!owner || !onOutlineProjection) return;
  const renders = univer.__getInjector().get(IRenderManagerService);
  let sheetId: string | undefined, frame: number | undefined;
  let row: ReturnType<typeof indexGridOutline>, column: ReturnType<typeof indexGridOutline>;

  /** Observes only the current panes and publishes visible group fragments once per frame. */
  function schedule(): void {
    if (!ready() || !sheetId || !row && !column || frame !== undefined) return;
    frame = owner!.requestAnimationFrame(() => {
      frame = undefined;
      const render = renders.getRenderUnitById(grid.getId());
      if (!render || !sheetId || !row && !column || grid.getActiveSheet().getSheetId() !== sheetId) return;
      onOutlineProjection!({
        sheetId, ...(row && { row: projectGridOutlineAxis(row, grid, render, column?.thickness ?? 0) }),
        ...(column && { column: projectGridOutlineAxis(column, grid, render, row?.thickness ?? 0) })
      });
    });
  }

  /** @param changed - Whether a revision changed the active worksheet's outline. */
  function sync(changed = false): void {
    const next = grid.getActiveSheet().getSheetId();
    if (sheetId === next && !changed) return;
    sheetId = next;
    const outline = workbook.worksheetView(next).showHeadings ? workbook.worksheetOutline(next) : undefined;
    row = indexGridOutline(outline?.row, "row");
    column = indexGridOutline(outline?.column, "column");
    surface.style.left = `${row?.thickness ?? 0}px`;
    surface.style.top = `${column?.thickness ?? 0}px`;
    if (row || column) schedule();
    else onOutlineProjection!(null);
  }

  const events = [api.addEvent(api.Event.Scroll, schedule), api.addEvent(api.Event.SheetZoomChanged, schedule)];
  const bounds = new ResizeObserver(schedule);
  bounds.observe(surface);
  return {
    sync, schedule,
    /** Stops viewport observation and removes stale host controls. */
    dispose(): void {
      if (frame !== undefined) owner.cancelAnimationFrame(frame);
      bounds.disconnect();
      for (const event of events) event.dispose();
      onOutlineProjection(null);
    }
  };
}
