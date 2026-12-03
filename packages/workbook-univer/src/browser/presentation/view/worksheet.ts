import { WorksheetHiddenState } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { SetWorksheetHideMutation } from "@univerjs/sheets";
import type { WorkbookWorksheetChange, WorkbookWorksheetVisibility } from "@quirekit/workbook";
import type { UniverGridWorkbook } from "../../types";

const nativeVisibility = { visible: WorksheetHiddenState.VISIBLE, hidden: WorksheetHiddenState.HIDDEN,
  veryHidden: WorksheetHiddenState.VERY_HIDDEN } as const;

/** @param visibility - Worksheet display state. @returns Native worksheet visibility, independent of row and column flags. */
export function projectGridWorksheetVisibility(visibility: WorkbookWorksheetVisibility | undefined): WorksheetHiddenState {
  return nativeVisibility[visibility ?? "visible"];
}

/** @param api - Native mutation service. @param workbook - Mounted projection.
 * @param changes - Visibility edits in publication order, with stable worksheet identities.
 * @param nextActive - Canonical replacement for a worksheet that is about to be hidden. */
export function replayGridWorksheetVisibility(api: FUniver, workbook: UniverGridWorkbook, changes: readonly WorkbookWorksheetChange[], nextActive?: string): void {
  const final = new Map(changes.map(({ sheetId, after }) => [sheetId, projectGridWorksheetVisibility(after?.visibility)]));
  const unitId = workbook.getId();
  /** @param subUnitId - Native sheet identity. @param hidden - Committed sheet visibility. */
  function update(subUnitId: string, hidden: WorksheetHiddenState): void {
    // The projection keeps each user's active sheet when a replayed reveal adds another visible tab.
    if (!api.syncExecuteCommand(SetWorksheetHideMutation.id, { unitId, subUnitId, hidden }, { fromCollab: true })) {
      throw new Error("无法更新工作表的可见性。");
    }
  }
  for (const [id, state] of final) if (state === WorksheetHiddenState.VISIBLE) update(id, state);
  if (nextActive) {
    // Switch before hiding the old active sheet so the renderer has no implicit replacement to choose.
    const sheet = workbook.getSheetBySheetId(nextActive);
    if (!sheet) throw new Error("找不到要切换的工作表。");
    workbook.setActiveSheet(sheet);
  }
  for (const [id, state] of final) if (state !== WorksheetHiddenState.VISIBLE) update(id, state);
}
