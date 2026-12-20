import { maximumWorkbookZoomPercent, minimumWorkbookZoomPercent } from "@quirekit/workbook";
import { getViewportByCell, IRenderManagerService, SetScrollOperation, SetZoomRatioOperation } from "@univerjs/preset-sheets-core";
import type { GridMountContext } from "../mount/types";
import type { UniverGridWorkbook } from "../types";

/** @param context - Projection-only command authority. @param workbook - Mounted native workbook.
 * @param schedule - Refreshes geometry once the viewport has moved.
 * @returns A touch magnifier shared between the two-finger gesture and local view controls. */
export function createTouchZoom({ univer, univerAPI, options, state, replay }: GridMountContext, workbook: UniverGridWorkbook,
  schedule: () => void) {
  const renders = univer.__getInjector().get(IRenderManagerService);
  const unitId = workbook.getId();
  let previousSheet = "", previousPercent = 0;

  /** @param sheetId - Sheet the user started viewing. @param percent - Requested display percentage.
   * @returns Whether the projection accepted this local change. */
  function set(sheetId: string, percent: number): boolean {
    if (state.destroyed || !state.ready || workbook.getActiveSheet().getSheetId() !== sheetId
      || !Number.isInteger(percent) || percent < minimumWorkbookZoomPercent || percent > maximumWorkbookZoomPercent) return false;
    const accepted = replay(() => univerAPI.syncExecuteCommand(SetZoomRatioOperation.id,
      { unitId, subUnitId: sheetId, zoomRatio: percent / 100 }));
    schedule();
    return accepted;
  }

  /** Publishes only actual scale or sheet changes, never per-scroll Vue state. */
  function sync(): void {
    const render = renders.getRenderUnitById(unitId);
    if (!render) return;
    const sheetId = workbook.getActiveSheet().getSheetId();
    const percent = Math.round(render.scene.getAncestorScale().scaleX * 100);
    if (sheetId === previousSheet && percent === previousPercent) return;
    previousSheet = sheetId;
    previousPercent = percent;
    options.onTouchZoom?.({ sheetId, percent, set: value => set(sheetId, value) });
  }

  /** @param first - Finger already on the canvas. @param second - Second finger.
   * @returns A pinch tracking the same worksheet point beneath the moving midpoint. */
  function begin(first: PointerEvent, second: PointerEvent) {
    const render = renders.getRenderUnitById(unitId);
    if (!render) return;
    const canvas = render.engine.getCanvasElement();
    if (second.target !== canvas) return;
    const sheet = workbook.getActiveSheet();
    const sheetId = sheet.getSheetId();
    const worksheet = sheet.getSheet();
    const { startRow, startColumn } = worksheet.getFreeze();
    const { scene } = render;
    const pane = getViewportByCell(Math.max(0, startRow), Math.max(0, startColumn), scene, worksheet);
    if (!pane) return;
    const rect = canvas.getBoundingClientRect();
    const scale = scene.getAncestorScale().scaleX;
    let one = first, two = second;
    /** @returns Distance and midpoint in the renderer's CSS pixel space. */
    function points() {
      return {
        length: Math.hypot(one.clientX - two.clientX, one.clientY - two.clientY),
        x: ((one.clientX + two.clientX) / 2 - rect.left) * canvas.clientWidth / rect.width,
        y: ((one.clientY + two.clientY) / 2 - rect.top) * canvas.clientHeight / rect.height
      };
    }
    const initial = points();
    if (initial.length < 10) return;
    const x = pane.viewportScrollX + initial.x / scale;
    const y = pane.viewportScrollY + initial.y / scale;
    let last = Math.round(scale * 100);

    return {
      /** @param event - Latest position from either finger. */
      move(event: PointerEvent): void {
        if (event.pointerId === first.pointerId) one = event;
        else if (event.pointerId === second.pointerId) two = event;
      },
      /** Applies at most one zoom and scroll to the original sheet per animation frame. */
      update(): void {
        if (state.destroyed || workbook.getActiveSheet().getSheetId() !== sheetId) return;
        const point = points();
        const percent = Math.max(minimumWorkbookZoomPercent, Math.min(maximumWorkbookZoomPercent,
          Math.round(100 * scale * point.length / initial.length)));
        if (percent !== last && !set(sheetId, percent)) return;
        last = percent;
        univerAPI.syncExecuteCommand(SetScrollOperation.id, {
          unitId, sheetId, sheetViewStartRow: 0, sheetViewStartColumn: 0,
          offsetX: Math.max(0, x - point.x * 100 / percent),
          offsetY: Math.max(0, y - point.y * 100 / percent)
        });
        schedule();
      }
    };
  }
  return { sync, begin };
}
