import { sameWorkbookWorksheetView } from "../../../presentation/view/settings";
import type { WorkbookWorksheetView, WorkbookWorksheetViewChange } from "../../../presentation/view/types";

/** @param published - Committed view lookup. @returns Draft-only views with reversible net effects. */
export function createWorkbookViewDraft(published: (sheetId: string) => WorkbookWorksheetView) {
  const changes = new Map<string, WorkbookWorksheetViewChange>();
  return {
    /** @param sheetId - Worksheet in this batch. @returns Its current staged view. */
    read(sheetId: string): WorkbookWorksheetView {
      return changes.get(sheetId)?.after ?? published(sheetId);
    },
    /** @param sheetId - Affected worksheet. @param after - Validated settings. @returns Whether this stage changed the view. */
    write(sheetId: string, after: WorkbookWorksheetView): boolean {
      const before = published(sheetId);
      if (sameWorkbookWorksheetView(changes.get(sheetId)?.after ?? before, after)) return false;
      if (sameWorkbookWorksheetView(before, after)) changes.delete(sheetId);
      else changes.set(sheetId, Object.freeze({ sheetId, before, after }));
      return true;
    },
    /** @returns Latest net change of each affected worksheet. */
    changes(): readonly WorkbookWorksheetViewChange[] { return Object.freeze([...changes.values()]); }
  };
}
