import type { FUniver } from "@univerjs/core/facade";
import { KeyCode } from "@univerjs/preset-sheets-core";
import { SetSelectionsOperation, type ISetSelectionsOperationParams } from "@univerjs/sheets";
import type { GridMountState } from "../mount/types";
import { replayGridSelection } from "../selection";
import type { WorkbookGridOptions, WorkbookGridSelection } from "../types";

// The public selection operation exposes the phase type but does not re-export its enum.
const moveEnd: NonNullable<ISetSelectionsOperationParams["type"]> = 2;

const exitKeys = new Set([KeyCode.ENTER, KeyCode.TAB, KeyCode.ARROW_LEFT, KeyCode.ARROW_RIGHT, KeyCode.ARROW_UP, KeyCode.ARROW_DOWN]);

/** @param key - Key on an actual close operation. @returns Whether the grid would leave the cell on that key. */
export function isGridExitKey(key: KeyCode | undefined): boolean {
  return key !== undefined && exitKeys.has(key);
}

/** @param api - Selection operation service for this grid.
 * @param options - Current formula or native draft and its publication authority.
 * @param state - Guards against replacing a newer selection or a disposed mount.
 * @param active - Current unprojected selection, before a gesture changes the active cell.
 * @returns Subscription to release with the grid. */
export function bindDraftNavigation(api: FUniver, options: WorkbookGridOptions, state: GridMountState, active: () => WorkbookGridSelection | null) {
  let pending = false;
  return api.addEvent(api.Event.BeforeCommandExecute, event => {
    if (event.id !== SetSelectionsOperation.id || !state.ready || state.destroyed || state.replaying) return;
    const next = event.params as ISetSelectionsOperationParams | undefined;
    if (next?.type === undefined || next.type > moveEnd) return;
    const draft = options.activeTextEditing?.();
    if (!draft?.commitBeforeNavigation) return;
    // The native canvas tracks the whole gesture. Only its final rectangle can change the workbook selection.
    event.cancel = true;
    if (next.type !== moveEnd || pending) return;
    const original = active();
    if (!original || next.subUnitId !== original.cell.sheetId) return;
    pending = true;
    void draft.commitBeforeNavigation().then(accepted => {
      if (state.destroyed || !state.ready) return;
      const native = api.getActiveWorkbook();
      const sheet = native?.getActiveSheet();
      if (!native || !sheet || sheet.getSheetId() !== next.subUnitId) return;
      if (accepted) {
        if (!options.activeTextEditing?.()) api.syncExecuteCommand(SetSelectionsOperation.id, next);
      } else if (options.activeTextEditing?.() === draft) {
        replayGridSelection(api, native.getId(), sheet, original);
        draft.focus();
      }
    }).catch(options.onError).finally(() => { pending = false; });
  });
}
