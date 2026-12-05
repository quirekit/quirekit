import { formatWorkbookRange, isWorkbookRangeOrder, mapWorkbookPosition, reverseWorkbookPositionEdit, sameWorkbookAxisOutline, sameWorkbookDimensions, sameWorkbookInputValue,
  sameWorkbookStructuredTableSorts, WorkbookError,
  type WorkbookAddress, type WorkbookCell, type WorkbookDraft, type WorkbookPositionEdit } from "@quirekit/workbook";
import { validWorkbookRoomIdentity } from "../request";
import type { WorkbookRoomCursor, WorkbookRoomRecord, WorkbookRoomStore } from "../types";
import type { WorkbookActivityCategory, WorkbookActivityCellDetail, WorkbookActivityEntry, WorkbookActivityInput, WorkbookActivityPage, WorkbookActivityQuery } from "./types";

const recordsPerPage = 12;
const finalizationCategories = { mark: "markFinal", confirm: "confirmFinal", cancel: "cancelFinal",
  settings: "finalizationPolicy", restore: "restoreFinal" } as const satisfies Record<string, WorkbookActivityCategory>;

/** @param store - Serialized durable log. @param room - Authorized room. @param head - Trusted current clocks.
 * @param query - Whole-room or historical cell page. @param sheetExists - Current sheet membership for a new cell query.
 * @returns A bounded newest-first activity page with no private request fields. */
export function readWorkbookActivity(store: WorkbookRoomStore, room: string, head: WorkbookRoomCursor, query: WorkbookActivityQuery,
  sheetExists: (id: string) => boolean): WorkbookActivityPage {
  if (!query || typeof query !== "object" || Array.isArray(query)) throw invalid();
  const continuation = "cursor" in query ? query.cursor : undefined;
  if (continuation !== undefined && (!continuation || typeof continuation !== "object" || "cell" in query)) throw invalid();
  const before = continuation ? continuation.before : head.sequence + 1;
  let cell = continuation ? continuation.cell : "cell" in query ? query.cell : undefined;
  if (!Number.isSafeInteger(before) || before < 1 || before > head.sequence + 1) throw invalid();
  if (cell !== undefined || "cell" in query) {
    if (!cell || !validWorkbookRoomIdentity(cell.sheetId)) throw invalid();
    const { sheetId, row, column } = cell;
    formatWorkbookRange({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column });
    if (!continuation && (!sheetExists(cell.sheetId) || !("revision" in query) || query.revision !== head.revision)) {
      throw new WorkbookError("stale-revision", "The workbook changed. Pick the current cell again to view its history.");
    }
    cell = { sheetId: cell.sheetId, row: cell.row, column: cell.column };
  }
  const count = Math.min(recordsPerPage, before - 1);
  if (!count) return { entries: [] };
  const lower = before - count - 1;
  const records = store.entries(room, lower, count);
  if (records.length !== count || records.some((entry, index) => entry.sequence !== lower + index + 1)) {
    throw new WorkbookError("stale-revision", "Workbook activity is unavailable at the requested position.");
  }
  const entries: WorkbookActivityEntry[] = [];
  for (let index = records.length - 1; index >= 0; index--) {
    const record = records[index]!;
    const { receipt } = record.entry;
    if (receipt.revision === receipt.baseRevision) {
      if (!cell && record.finalization) { entries.push(present(record)); continue; }
      const protection = record.protectionChanges?.[0];
      const range = protection?.after ?? protection?.before;
      if (range && (!cell || range.sheetId === cell.sheetId && range.startRow <= cell.row && cell.row <= range.endRow
        && range.startColumn <= cell.column && cell.column <= range.endColumn)) entries.push(present(record));
      continue;
    }
    if (!cell) { entries.push(present(record)); continue; }
    if (record.entry.checkpoint) return { entries: [...entries, present(record)] };
    // A cell query walks from the current meaning of a position to its predecessor before reading older input diffs.
    const previous = previousCell(record, cell);
    if (!previous || previous.row !== cell.row || previous.column !== cell.column) {
      entries.push(present(record, { kind: "move", address: cell, previous }));
    } else {
      const change = record.entry.draft.changes.find(({ address }) => address.sheetId === cell!.sheetId && address.row === cell!.row && address.column === cell!.column);
      if (change) entries.push(present(record, { kind: "input", address: cell, before: input(change.before), after: input(change.after),
        format: Boolean(change.format) || !change.hyperlink && sameWorkbookInputValue(change.before, change.after),
        ...(change.hyperlink && { hyperlink: change.hyperlink }) }));
    }
    if (!previous) return { entries };
    cell = previous;
  }
  return { entries, ...(lower > 0 && { next: { before: lower + 1, ...(cell && { cell }) } }) };
}

/** @param cell - Native input patch. @returns Displayable input without large character formatting arrays. */
function input(cell: WorkbookCell | null): WorkbookActivityInput | null {
  if (cell?.kind === "image") return { kind: "image", ...(cell.alt && { alt: cell.alt }) };
  return cell?.kind === "value" ? { kind: "value", value: cell.value } : cell;
}

/** @param record - Confirmed transition. @param current - Cell at the current revision. @returns Cell immediately before it, or null on creation. */
function previousCell(record: WorkbookRoomRecord, current: WorkbookAddress): WorkbookAddress | null {
  const { kind, draft } = record.entry;
  if (draft.worksheetDelta && !draft.worksheetDelta.before.some(sheet => sheet.id === current.sheetId)) return null;
  const steps = draft.positionEdits ?? [];
  let cell: WorkbookAddress | null = current;
  if (kind === "undo") {
    for (const step of steps) if (cell) cell = mapWorkbookPosition(cell, step);
  } else {
    for (let index = steps.length - 1; cell && index >= 0; index--) cell = backward(cell, steps[index]!);
  }
  return cell;
}

/** @param cell - Cell in the resulting layout. @param step - Authored position edit. @returns Predecessor without allocating a whole inverse permutation. */
function backward(cell: WorkbookAddress, step: WorkbookPositionEdit): WorkbookAddress | null {
  if (cell.sheetId !== step.sheetId) return cell;
  if (!isWorkbookRangeOrder(step)) return mapWorkbookPosition(cell, reverseWorkbookPositionEdit(step));
  if (cell.column < step.startColumn || cell.column > step.endColumn || cell.row < step.startRow || cell.row > step.endRow) return cell;
  const across = step.axis === "column";
  const source = step.destinations.indexOf(across ? cell.column : cell.row);
  if (source < 0) return null;
  return across ? { ...cell, column: step.startColumn + source } : { ...cell, row: step.startRow + source };
}

/** @param record - Confirmed stored transition. @param cell - Scoped detail when one cell was requested. @returns An authorized activity entry. */
function present(record: WorkbookRoomRecord, cell?: WorkbookActivityCellDetail): WorkbookActivityEntry {
  const { receipt, kind, draft } = record.entry;
  const sheet = draft.worksheetDelta?.changes[0];
  const protection = receipt.revision === receipt.baseRevision ? record.protectionChanges?.[0] : undefined;
  const scope = protection?.after ?? protection?.before ?? draft.ranges[0];
  const location = cell?.address ?? draft.changes[0]?.address
    ?? (sheet?.after ? { sheetId: sheet.sheetId, row: 0, column: 0 } : scope && { sheetId: scope.sheetId, row: scope.startRow, column: scope.startColumn });
  const finalization = record.finalization && finalizationCategories[record.finalization.kind];
  return { sequence: record.sequence, revision: receipt.revision, author: record.author, kind, changedCells: receipt.changedCells,
    categories: finalization ? [finalization] : protection ? [protection.after ? "protectRange" : "unprotectRange"]
      : record.entry.checkpoint ? ["restore"] : categories(draft), ...(record.acceptedAt !== undefined && { acceptedAt: record.acceptedAt }),
    ...(location && { location }), ...(cell && { cell }) };
}

/** @param draft - Changed scopes of the confirmed workbook transaction. @returns Domains exposed as product labels. */
function categories(draft: WorkbookDraft): WorkbookActivityCategory[] {
  return [
    ...(draft.changes.length ? ["cells" as const] : []), ...(draft.changes.some(change => change.format) ? ["format" as const] : []),
    ...(draft.changes.some(change => change.hyperlink) ? ["hyperlink" as const] : []),
    ...(draft.positionEdits?.length ? ["position" as const] : []), ...(draft.worksheetDelta ? ["worksheet" as const] : []),
    ...(draft.viewChanges?.length ? ["view" as const] : []), ...(draft.filterChanges?.length ? ["filter" as const] : []),
    ...(draft.sortChanges?.length || draft.structuredTableChanges?.some(({ before, after }) => !sameWorkbookStructuredTableSorts(before?.sorts, after?.sorts)) ? ["sort" as const] : []),
    ...(draft.dimensionChanges?.some(({ before: { rows, columns }, after }) =>
      !sameWorkbookDimensions({ rows, columns }, { rows: after.rows, columns: after.columns })) ? ["dimensions" as const] : []),
    ...(draft.dimensionChanges?.some(({ before, after }) => !sameWorkbookAxisOutline(before.outline?.row, after.outline?.row)
      || !sameWorkbookAxisOutline(before.outline?.column, after.outline?.column)) ? ["outline" as const] : []),
    ...(draft.chartChanges?.length ? ["chart" as const] : []),
    ...(draft.pictureChanges?.length ? ["picture" as const] : []), ...(draft.shapeChanges?.length ? ["shape" as const] : []),
    ...(draft.mergeChanges?.length ? ["merge" as const] : []),
    ...(draft.definedNameChanges?.length ? ["definedName" as const] : []), ...(draft.pivotChanges?.length ? ["pivot" as const] : []),
    ...(draft.structuredTableChanges?.length ? ["structuredTable" as const] : []),
    ...(draft.calculationSettingsChange || draft.externalLinkChanges?.length || draft.recalculation ? ["calculation" as const] : []),
    ...(draft.commentChanges?.length ? ["comment" as const] : []),
    ...(draft.validationChanges?.length ? ["validation" as const] : []), ...(draft.conditionalFormatChanges?.length ? ["conditionalFormat" as const] : []),
    ...(draft.checkboxChanges?.length ? ["checkbox" as const] : []),
    ...(draft.cleanupEffects?.length ? ["cleanup" as const] : []),
    ...(draft.tableAssemblyEffects?.length || draft.mergeRecipeChanges?.length ? ["assembly" as const] : [])
  ];
}

/** @returns Invalid activity cursor or request. */
function invalid(): WorkbookError { return new WorkbookError("invalid-input", "Invalid workbook activity query."); }
