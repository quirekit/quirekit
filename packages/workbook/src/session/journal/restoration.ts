import { WorkbookError } from "../../model/error";
import { workbookColumns, workbookRows } from "../../model/range";
import type { WorkbookRange, WorkbookSnapshot } from "../../model/types";
import { sameWorkbookDashboard } from "../../presentation/dashboard/model";
import { sameWorkbookReconciliationRule } from "../../data/assembly/reconciliation/rule";
import type { WorkbookWorksheetChange } from "../../structure/types";
import { workbookWorksheetLocation } from "../../structure/worksheets";
import type { WorkbookReceipt, WorkbookRevisionEvent } from "../types";
import type { createWorkbookRevisionModels } from "./models";
import type { WorkbookJournalEntry, WorkbookPublicationPolicy } from "./types";

/** @param models - Installed workbook, including identities reserved since the historical revision.
 * @param dateSystem - Original workbook calendar. @param baseRevision - Current publication clock.
 * @param kind - Commit or author history move. @param operationId - Trusted publication identity.
 * @param target - Historical checkpoint. @param policy - Trusted replay or new durable write.
 * @returns Complete detached checkpoint and write scope for an atomic restoration. */
export function prepareWorkbookRestoration(models: ReturnType<typeof createWorkbookRevisionModels>, dateSystem: "1900" | "1904",
  baseRevision: number, kind: WorkbookRevisionEvent["kind"], operationId: string, target: WorkbookSnapshot, policy: WorkbookPublicationPolicy) {
  if (target.id !== models.store.id || target.name !== models.store.name || (target.dateSystem ?? "1900") !== dateSystem
    || !Number.isSafeInteger(target.revision) || target.revision < 0 || target.revision >= baseRevision) {
    throw new WorkbookError("invalid-input", "A workbook can only restore an earlier checkpoint from the same workbook.");
  }
  const revision = baseRevision + 1;
  if (!Number.isSafeInteger(revision)) throw new WorkbookError("resource-limit", "Workbook revision limit reached.");
  if (policy.replay && (policy.replay.revision !== revision || policy.replay.changedCells !== 0 || policy.replay.restoredFromRevision !== target.revision)) {
    throw new WorkbookError("invalid-input", "The restored checkpoint does not match its workbook receipt.");
  }

  // The target supplies contents and layout. The current clock and allocated identities never run backward.
  const liveSheets = new Set(target.sheets.map(sheet => sheet.id));
  const liveCharts = new Set(target.charts?.map(chart => chart.id.toLowerCase()));
  const next = { ...target, revision,
    retiredSheetIds: [...new Set([...models.worksheetIds, ...(target.retiredSheetIds ?? [])])].filter(id => !liveSheets.has(id)),
    retiredChartIds: [...new Set([...models.charts.identities(), ...(target.retiredChartIds ?? [])])].filter(id => !liveCharts.has(id)) };
  const before = new Map(models.store.worksheetList().map((sheet, index) => [sheet.id, workbookWorksheetLocation(sheet, index)]));
  const after = new Map(target.sheets.map((sheet, index) => [sheet.id, workbookWorksheetLocation(sheet, index)]));
  const directory = new Set([...before.keys(), ...after.keys()]);
  const worksheetChanges: WorkbookWorksheetChange[] = [];
  const scopes: WorkbookRange[] = [];
  for (const sheetId of directory) {
    const prior = before.get(sheetId) ?? null;
    const restored = after.get(sheetId) ?? null;
    if (prior?.name !== restored?.name || prior?.index !== restored?.index || prior?.tabColor !== restored?.tabColor
      || (prior?.visibility ?? "visible") !== (restored?.visibility ?? "visible") || !sameWorkbookDashboard(prior?.dashboard, restored?.dashboard)
      || !sameWorkbookReconciliationRule(prior?.reconciliationRule, restored?.reconciliationRule)) {
      worksheetChanges.push({ sheetId, before: prior, after: restored });
    }
    scopes.push({ sheetId, startRow: 0, startColumn: 0, endRow: workbookRows - 1, endColumn: workbookColumns - 1 });
  }
  const receipt = Object.freeze<WorkbookReceipt>({ operationId, baseRevision, revision, changedCells: 0,
    restoredFromRevision: target.revision, worksheetChanges });
  const entry: WorkbookJournalEntry = { version: 1, workbookId: target.id, kind, receipt,
    draft: { changes: [], ranges: [], risk: "policy" }, checkpoint: target };
  return { next, scopes, entry, receipt };
}
