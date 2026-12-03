import {
  isWorkbookAxisMove, isWorkbookAxisSplice, isWorkbookCellShift, isWorkbookRowOrder, mapWorkbookMovedReference, mapWorkbookPosition,
  mapWorkbookRange, reverseWorkbookPositionEdit, workbookAxisMoveRanges, workbookCellShiftWriteRange, workbookPositionEdits, workbookRangeContains, workbookRangesOverlap,
  type WorkbookPositionEdit, type WorkbookRange
} from "@quirekit/workbook";
import { workbookRoomIntervening } from "../log";
import type { WorkbookRoomStore } from "../types";
import type { WorkbookQueryColumn, WorkbookQueryGrant, WorkbookQueryLayout } from "./types";

const maximumCachedLayouts = 20;
const maximumUndoLayouts = 512;

/** @param layout - Previously authorized rectangle and headings. @param edit - One committed structure change.
 * @returns Current coordinates, or null if the field-to-record correspondence was lost. */
function project(layout: WorkbookQueryLayout, edit: WorkbookPositionEdit): WorkbookQueryLayout | null {
  const { range } = layout;
  if (edit.sheetId !== range.sheetId) return layout;
  if (isWorkbookCellShift(edit)) return workbookRangesOverlap(range, workbookCellShiftWriteRange(edit)) ? null : layout;
  if (!isWorkbookAxisSplice(edit) && !isWorkbookAxisMove(edit)) {
    if (!workbookRangesOverlap(range, edit)) return layout;
    // A row order confined to this data region must carry all selected fields together.
    const covered = isWorkbookRowOrder(edit) && edit.startRow > range.startRow && edit.endRow <= range.endRow
      && [...layout.criteria, ...layout.results].every(({ column }) => edit.startColumn <= column && column <= edit.endColumn);
    return covered ? layout : null;
  }
  let next: WorkbookRange | null;
  if (isWorkbookAxisMove(edit)) {
    const [source, destination] = workbookAxisMoveRanges(edit);
    if (!workbookRangesOverlap(range, source) && !workbookRangesOverlap(range, destination)) return layout;
    if (!workbookRangeContains(source, range)) return null;
    next = mapWorkbookMovedReference(range, edit);
  } else next = mapWorkbookRange(range, edit);
  if (!next) return null;
  const { startRow } = next;

  /** @param field - Previously reviewed column. @returns Current column with the same header, if still present. */
  function columnAt(field: WorkbookQueryColumn): WorkbookQueryColumn | null {
    const mapped = mapWorkbookPosition({ sheetId: range.sheetId, row: range.startRow, column: field.column }, edit);
    return mapped && mapped.row === startRow ? { column: mapped.column, label: field.label } : null;
  }
  const criteria = layout.criteria.map(columnAt), results = layout.results.map(columnAt);
  if (criteria.some(field => !field) || results.some(field => !field)) return null;
  return { range: next, criteria: criteria.filter(field => field !== null), results: results.filter(field => field !== null) };
}

/** @param store - Authoritative edit log. @param room - Room namespace. @returns Lazy projection scoped to each publication's starting revision. */
export function createWorkbookQueryPositions(store: WorkbookRoomStore, room: string) {
  const positions = new Map<string, { sequence: number; layout: WorkbookQueryLayout | null; undo: Map<number, WorkbookQueryLayout> }>();

  /** @param grant - Verified publication. @param through - Confirmed room sequence. @returns Live source or null when retired. */
  return function current(grant: WorkbookQueryGrant, through: number): WorkbookQueryLayout | null {
    const { binding } = grant;
    if (binding.sequence > through) return null;
    const prior = positions.get(grant.id);
    let layout: WorkbookQueryLayout | null = prior ? prior.layout : binding;
    let sequence = prior?.sequence ?? binding.sequence;
    const beforeEdits = prior?.sequence === through ? prior.undo : new Map(prior?.undo);
    while (layout && sequence < through) {
      for (const record of workbookRoomIntervening(store, room, sequence, Math.min(through, sequence + 512))) {
        const { entry } = record;
        sequence = record.sequence;
        const undo = entry.kind === "undo";
        const directory = entry.draft.worksheetDelta;
        const currentSheets = undo ? directory?.before : directory?.after;
        const sheetId = layout.range.sheetId;
        if (entry.checkpoint || currentSheets?.every(sheet => sheet.id !== sheetId)) {
          layout = null;
          break;
        }
        // The durable draft keeps the authored direction even when undo applies its inverse.
        const edits = workbookPositionEdits(entry.draft);
        const original = record.original ?? sequence;
        const before = beforeEdits.get(original);
        if (undo && before) {
          // Undo of a deletion can restore records at the edge, where an ordinary insertion would be outside the range.
          layout = before;
          beforeEdits.delete(original);
        } else {
          const previous: WorkbookQueryLayout = layout;
          const moves = undo ? [...edits].reverse().map(reverseWorkbookPositionEdit) : edits;
          for (const edit of moves) if (layout) layout = project(layout, edit);
          if (!undo && layout && layout !== previous) {
            beforeEdits.set(original, previous);
            if (beforeEdits.size > maximumUndoLayouts) beforeEdits.delete(beforeEdits.keys().next().value!);
          }
        }
        if (!layout) break;
      }
    }
    if (!layout) beforeEdits.clear();
    positions.delete(grant.id);
    positions.set(grant.id, { sequence: through, layout, undo: beforeEdits });
    if (positions.size > maximumCachedLayouts) positions.delete(positions.keys().next().value!);
    return layout;
  };
}
