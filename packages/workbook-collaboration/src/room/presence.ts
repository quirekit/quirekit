import { formatWorkbookRange, type WorkbookJournalEntry, type WorkbookRange, type WorkbookSnapshot } from "@quirekit/workbook";
import { validWorkbookRoomIdentity } from "./request";
import type { WorkbookPresenceSelection, WorkbookSelectionRequest } from "./types";

/** @param current - Newest revision with a coordinate change so far. @param entry - Confirmed structural or literal transition.
 * @returns Revision that defines how selected coordinates are interpreted. */
export function workbookCoordinateRevision(current: number, { draft, receipt, checkpoint }: WorkbookJournalEntry): number {
  return checkpoint || draft.positionEdits?.length || draft.worksheetDelta || draft.mergeChanges?.length ? receipt.revision : current;
}

/** @param baseline - Immutable workbook seed. @returns Current sheet identities and coordinate revision independent of record reads. */
export function createWorkbookPresenceBasis(baseline: WorkbookSnapshot) {
  let revision = baseline.revision;
  let sheets = new Set(baseline.sheets.map(sheet => sheet.id));
  return {
    get revision() { return revision; },
    /** @param entry - Committed journal transition. */
    record(entry: WorkbookJournalEntry): void {
      revision = workbookCoordinateRevision(revision, entry);
      if (entry.checkpoint) sheets = new Set(entry.checkpoint.sheets.map(sheet => sheet.id));
      else if (entry.draft.worksheetDelta) sheets = new Set(entry.draft.worksheetDelta.after.map(sheet => sheet.id));
    },
    /** @param selection - Candidate from an authenticated reader. @param head - Current confirmed content revision.
     * @returns Checked detached coordinates, null for explicit clear, or undefined to ignore malformed or stale data. */
    project(selection: WorkbookSelectionRequest | null, head: number): WorkbookPresenceSelection | null | undefined {
      if (selection === null) return null;
      if (!selection || !Number.isSafeInteger(selection.revision) || selection.revision < revision || selection.revision > head) return undefined;
      const box = readWorkbookPresenceRange(selection.range);
      return box && sheets.has(box.sheetId) ? { range: box, coordinateRevision: revision } : undefined;
    }
  };
}

/** @param range - Untrusted protocol input. @returns A canonical rectangle containing only public range fields. */
export function readWorkbookPresenceRange(range: WorkbookRange): WorkbookRange | undefined {
  if (!range || !validWorkbookRoomIdentity(range.sheetId)) return undefined;
  try { formatWorkbookRange(range); } catch { return undefined; }
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  return { sheetId, startRow, endRow, startColumn, endColumn };
}
