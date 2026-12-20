import { BooleanNumber } from "@univerjs/core";
import { revealGridDrawing } from "../presentation/drawing/viewport";
import type { bindGridMountPresentation } from "./presentation";
import type { GridMountContext } from "./types";

/**
 * @param context - Grid instance, live readiness and host options.
 * @param workbook - Active workbook facade.
 * @param navigate - Defer until the viewport is ready.
 * @returns Drawing selection and focus actions for this mount.
 */
export function gridDrawingSelection(
  { state, options, univerAPI }: Pick<GridMountContext, "state" | "options" | "univerAPI">,
  workbook: ReturnType<typeof bindGridMountPresentation>["workbook"],
  navigate: (run: () => void) => void
) {
  const { parent } = options;
  /** @param id - Object to reveal through the current worksheet view. */
  function selectDrawing(id: string): void {
    navigate(() => {
      const drawing = state.drawings!.drawing(id);
      if (!drawing) return;
      if (workbook.getSheetBySheetId(drawing.anchor.sheetId)?.getSheet().isSheetHidden() === BooleanNumber.TRUE) {
        options.onError(new Error("目标工作表已隐藏，请先取消隐藏。"));
        return;
      }
      state.drawings!.clear();
      revealGridDrawing(univerAPI, workbook, drawing.anchor);
      state.drawings!.select([drawing]);
      parent.focus({ preventScroll: true });
    });
  }

  /** @returns Whether the current worksheet's drawings took focus. */
  function selectAllDrawings(): boolean {
    if (!state.ready || !state.drawings?.selectAll(workbook.getActiveSheet().getSheetId())) return false;
    parent.focus({ preventScroll: true });
    return true;
  }

  return { selectDrawing, selectAllDrawings };
}
