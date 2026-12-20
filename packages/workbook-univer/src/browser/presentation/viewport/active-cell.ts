import type { GridMountContext } from "../../mount/types";
import { getViewportByCell, IRenderManagerService } from "@univerjs/preset-sheets-core";
import type { WorkbookAddress } from "@quirekit/workbook";
import { sourceGridCell } from "../../row-view/coordinates";
import { bindGridTouch } from "../../touch/bind";
import { readGridSelection } from "../../selection";
import type { UniverGridWorkbook, WorkbookGridCellAnchor } from "../../types";
import { readGridViewportProjection } from "./coordinates";
import { readGridColumnHeading } from "./headings";

/** @param context - Mounted canvas services and native events.
 * @param workbook - Projected sheet.
 * @param ready - Whether a cell may currently own the overlay.
 * @returns Frame-bounded geometry for a single requested active cell. */
export function bindGridCellAnchor(
  context: GridMountContext, workbook: UniverGridWorkbook, ready: () => boolean
) {
  const { univer, univerAPI: api, options } = context;
  const { parent, onCellAnchor, onColumnHeading } = options;
  const owner = parent.ownerDocument.defaultView;
  if (!owner || !onCellAnchor && !onColumnHeading && !options.onTouchEdit) return;
  const renders = univer.__getInjector().get(IRenderManagerService);
  let nextFrame: number | undefined;
  let editing = false;
  let resized = false;

  /** @param cell - Current cell in worksheet coordinates, also used for identifying its frozen viewport.
   * @returns The visible cell rectangle relative to the grid host, or null. */
  function bounds(cell: WorkbookAddress): WorkbookGridCellAnchor | null {
    const { row, column } = cell;
    const sheet = workbook.getActiveSheet();
    const render = renders.getRenderUnitById(workbook.getId());
    const native = sheet.getSkeleton()?.getCellWithCoordByIndex(row, column);
    if (!render || !native || native.isMerged && !native.isMergedMainCell) return null;
    const { scene, engine } = render;
    const pane = getViewportByCell(row, column, scene, sheet.getSheet());
    const canvas = engine.getCanvasElement();
    if (!canvas) return null;
    const area = native.isMergedMainCell ? native.mergeInfo : native;
    const rectangle = readGridViewportProjection(parent, canvas, scene)?.(pane, {
      left: area.startX, right: area.endX, top: area.startY, bottom: area.endY
    });
    return rectangle ? { cell: sourceGridCell(options, cell), ...rectangle } : null;
  }

  const touch = options.onTouchEdit ? bindGridTouch(context, renders, workbook, () => ready() && !editing, bounds, schedule) : undefined;

  /** Coalesces native selection, scrolling and resize into one layout observation. */
  function schedule(): void {
    if (nextFrame !== undefined) return;
    nextFrame = owner!.requestAnimationFrame(() => {
      nextFrame = undefined;
      if (editing || !ready()) { touch?.update(); onCellAnchor?.(null); onColumnHeading?.(null); return; }
      const sheet = workbook.getActiveSheet();
      const selection = readGridSelection(sheet);
      const { cell } = selection;
      touch?.update(selection, resized);
      resized = false;
      onCellAnchor?.(sourceGridCell(options, cell), () => bounds(cell));
      if (onColumnHeading) {
        const render = renders.getRenderUnitById(workbook.getId());
        const canvas = render?.engine.getCanvasElement();
        onColumnHeading(render && canvas ? readGridColumnHeading(parent, sheet, render.scene, canvas, cell) : null);
      }
    });
  }

  const listeners = [
    api.addEvent(api.Event.Scroll, schedule),
    api.addEvent(api.Event.SheetZoomChanged, schedule),
    api.addEvent(api.Event.SheetEditStarted, () => { editing = true; schedule(); }),
    api.addEvent(api.Event.SheetEditEnded, () => { editing = false; schedule(); })
  ];
  const size = new ResizeObserver(() => { resized = true; schedule(); });
  size.observe(parent);
  return {
    schedule, bounds,
    /** Releases the native subscriptions, pending frame and host anchor. */
    dispose(): void {
      if (nextFrame !== undefined) owner.cancelAnimationFrame(nextFrame);
      touch?.dispose();
      size.disconnect();
      for (const listener of listeners) listener.dispose();
      onCellAnchor?.(null);
      onColumnHeading?.(null);
    }
  };
}
