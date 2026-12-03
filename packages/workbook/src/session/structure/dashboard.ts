import { WorkbookError } from "../../model/error";
import { workbookRangesOverlap } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { copyWorkbookDashboard, editWorkbookDashboard, sameWorkbookDashboard, workbookDashboardRanges } from "../../presentation/dashboard/model";
import { relocateWorkbookDashboardComponent } from "../../presentation/dashboard/relocate";
import type { WorkbookDashboardEdit } from "../../presentation/dashboard/types";
import type { WorkbookAxisSplice, WorkbookWorksheetChange, WorkbookWorksheetIdentity } from "../../structure/types";
import { workbookWorksheetLocation, worksheetWriteRange } from "../../structure/worksheets";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftSource } from "../types";

/** @param overlay - Draft directory. @param authority - Workbook write policy. @param sheetId - Owner of the board.
 * @param edit - Component or settings update. @param scopes - Writes to recheck at publication.
 * @returns Exact metadata change in the existing worksheet order. */
export function editWorkbookDashboardWorksheet(overlay: ReturnType<typeof createWorkbookOverlay>,
  authority: Pick<WorkbookDraftSource, "authorize">, sheetId: string, edit: WorkbookDashboardEdit,
  scopes: WorkbookRange[]): WorkbookWorksheetChange | undefined {
  const directory = overlay.worksheetList();
  const index = directory.findIndex(entry => entry.id === sheetId);
  const previous = directory[index];
  if (!previous?.dashboard) throw new WorkbookError("invalid-input", "请选择仪表盘工作表。");
  const dashboard = copyWorkbookDashboard(editWorkbookDashboard(previous.dashboard, edit), directory, sheetId);
  if (sameWorkbookDashboard(previous.dashboard, dashboard)) return;
  const affected = [worksheetWriteRange(sheetId), ...workbookDashboardRanges(previous.dashboard), ...workbookDashboardRanges(dashboard)];
  authority.authorize(affected);
  scopes.push(...affected);
  const next = Object.freeze({ ...previous, dashboard });
  const updated = [...directory];
  updated[index] = next;
  overlay.setWorksheetList(Object.freeze(updated));
  return Object.freeze({ sheetId, before: workbookWorksheetLocation(previous, index), after: workbookWorksheetLocation(next, index) });
}

/** @param overlay - Current draft. @param authority - Range authorization. @param change - Source operation to reconcile.
 * @param scopes - Writes checked again at publication.
 * @returns Exact dashboard metadata changes caused by the source operation. */
export function reconcileWorkbookDashboardSources(overlay: ReturnType<typeof createWorkbookOverlay>,
  authority: Pick<WorkbookDraftSource, "authorize">, change: WorkbookAxisSplice | { readonly sheetId: string }, scopes: WorkbookRange[]): readonly WorkbookWorksheetChange[] {
  const directory = overlay.worksheetList();
  const changes: WorkbookWorksheetChange[] = [];
  const next = directory.map((sheet, index) => {
    const previous = sheet.dashboard;
    if (!previous || sheet.id === change.sheetId) return sheet;
    const components = previous.components.map(card => {
      if (card.kind === "text" || card.source?.sheetId !== change.sheetId) return card;
      return "axis" in change ? relocateWorkbookDashboardComponent(card, change) : { ...card, source: null };
    });
    const proposed = { ...previous, components };
    if (sameWorkbookDashboard(previous, proposed)) return sheet;
    const dashboard = copyWorkbookDashboard(proposed, directory, sheet.id);
    const bounds = [worksheetWriteRange(sheet.id), ...workbookDashboardRanges(previous), ...workbookDashboardRanges(dashboard)];
    authority.authorize(bounds);
    scopes.push(...bounds);
    const updated = Object.freeze({ ...sheet, dashboard });
    changes.push(Object.freeze({ sheetId: sheet.id, before: workbookWorksheetLocation(sheet, index), after: workbookWorksheetLocation(updated, index) }));
    return updated;
  });
  if (changes.length) overlay.setWorksheetList(Object.freeze(next));
  return changes;
}

/** @param directory - Draft sheets. @param scope - Affected area. @param action - User's structural operation. */
export function assertWorkbookDashboardShiftAllowed(directory: readonly WorkbookWorksheetIdentity[], scope: WorkbookRange, action: string): void {
  if (directory.some(sheet => workbookDashboardRanges(sheet.dashboard).some(range => workbookRangesOverlap(range, scope)))) {
    throw new WorkbookError("command-unavailable", `${action}涉及仪表盘的数据源，请调整选区或更改数据源。`);
  }
}
