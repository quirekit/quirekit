import { WorkbookError, workbookRangesOverlap, type WorkbookDraft, type WorkbookRange } from "@quirekit/workbook";
import type { WorkbookRoomEdit, WorkbookRoomRecord } from "./types";

/** @param draft - Confirmed transaction. @returns Exact ranges used to authorize it, including no-op write intent. */
export function workbookRoomScopes(draft: WorkbookDraft): readonly WorkbookRange[] { return draft.writeRanges ?? draft.ranges; }

/** @param draft - Confirmed transaction. @returns Whether it may move addressed coordinates or change the worksheet directory. */
function positionChanges(draft: WorkbookDraft): boolean { return Boolean(draft.worksheetDelta || draft.positionEdits?.length); }

/** @param edit - Candidate from a client. @param after - Operations committed since its captured basis.
 * @param customCells - Whether the host replaced the native literal command. @returns Whether all literal targets remain independently writable. */
export function canRebaseWorkbookLiterals(edit: WorkbookRoomEdit, after: Iterable<WorkbookRoomRecord>, customCells: boolean): boolean {
  if (!edit.rebaseLiterals || customCells || edit.acceptValidationWarnings) return false;
  if (!edit.commands.every(call => {
    if (call.name !== "setCells" || !call.params || typeof call.params !== "object" || !("cells" in call.params)) return false;
    const cells = call.params.cells;
    return Array.isArray(cells) && cells.every(row => Array.isArray(row) && row.every(cell =>
      cell === null || typeof cell === "object" && cell.kind === "value"));
  })) return false;
  const targets = edit.commands.map(call => call.target).filter(target => target !== "workbook");
  if (targets.length !== edit.commands.length) return false;
  for (const { entry: { draft, checkpoint } } of after) {
    if (checkpoint || positionChanges(draft) || draft.validationChanges?.length || draft.mergeChanges?.length || draft.filterChanges?.length
      || touches(targets, workbookRoomScopes(draft))) return false;
  }
  return true;
}

/** @param original - Target edit. @param later - Operations after the original edit or its inverse.
 * @param actorId - Authenticated author. Rejects history that could replace a newer writer's state. */
export function assertWorkbookHistoryScopes(original: WorkbookRoomRecord, later: Iterable<WorkbookRoomRecord>, actorId: string): void {
  const authored = original.entry.draft;
  const scopes = workbookRoomScopes(authored);
  for (const { actorId: other, entry: { draft, receipt }, protectionChanges } of later) {
    if (protectionChanges && receipt.baseRevision === receipt.revision) continue;
    if (other !== actorId && (positionChanges(authored) || positionChanges(draft) || touches(scopes, workbookRoomScopes(draft)))) {
      throw new WorkbookError("operation-conflict", "A later edit by another participant overlaps this history action.");
    }
  }
}

/** @param left - Affected ranges. @param right - Later scopes. @returns Whether they intersect in a worksheet. */
function touches(left: readonly WorkbookRange[], right: readonly WorkbookRange[]): boolean {
  const bySheet = new Map<string, WorkbookRange[]>();
  for (const range of right) {
    const existing = bySheet.get(range.sheetId);
    if (existing) existing.push(range);
    else bySheet.set(range.sheetId, [range]);
  }
  return left.some(range => bySheet.get(range.sheetId)?.some(changed => workbookRangesOverlap(range, changed)) === true);
}
