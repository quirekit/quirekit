import { isWorkbookAxisMove, mapWorkbookAddress, mapWorkbookMovedAddress, mapWorkbookMovedReference, mapWorkbookRange, resolveActiveWorkbookWorksheet,
  type WorkbookAddress, type WorkbookAxisMove, type WorkbookAxisSplice, type WorkbookWorksheetChange, type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import type { WorkbookGridPosition } from "./types";

/** @param address - Existing anchor. @param splice - Committed coordinate change.
 * @returns Surviving anchor or the coordinate at the removed edge. */
function mapAnchor(address: WorkbookAddress, splice: WorkbookAxisSplice): WorkbookAddress {
  return mapWorkbookAddress(address, splice) ?? { ...address, [splice.axis]: splice.index };
}

/** @param position - Position at the old revision. @param edits - Committed whole-axis changes in publication order.
 * @returns Active worksheet position at the newly published revision. */
export function relocateGridPosition(position: WorkbookGridPosition, edits: readonly (WorkbookAxisSplice | WorkbookAxisMove)[]): WorkbookGridPosition {
  if (!edits.some(edit => edit.sheetId === position.selection.range.sheetId)) return position;
  let { selection: { range, cell, axis }, viewport } = position;
  for (const splice of edits) {
    if (isWorkbookAxisMove(splice)) {
      const moved = mapWorkbookMovedReference(range, splice);
      if (moved && moved !== range) {
        range = moved;
        cell = mapWorkbookMovedAddress(cell, splice) ?? cell;
      }
      continue;
    }
    if (viewport) viewport = mapAnchor(viewport, splice);
    cell = mapAnchor(cell, splice);
    range = mapWorkbookRange(range, splice) ?? (splice.axis === "row"
      ? { ...range, startRow: splice.index, endRow: splice.index }
      : { ...range, startColumn: splice.index, endColumn: splice.index });
    cell = {
      ...cell, row: Math.max(range.startRow, Math.min(cell.row, range.endRow)),
      column: Math.max(range.startColumn, Math.min(cell.column, range.endColumn))
    };
  }
  return { selection: { range, cell, ...(axis && { axis }) }, viewport };
}

/** @param position - Current selection and viewport. @param changes - Committed worksheet actions.
 * @param directory - Surviving worksheets. @returns The position on its surviving sheet or an adjacent sheet's A1. */
export function worksheetGridPosition(
  position: WorkbookGridPosition, changes: readonly WorkbookWorksheetChange[], directory: readonly WorkbookWorksheetIdentity[]
): WorkbookGridPosition {
  const { sheetId } = position.selection.range;
  const next = resolveActiveWorkbookWorksheet(sheetId, changes, directory);
  if (next === undefined || next === sheetId) return position;
  return gridPositionAtSheetStart(next);
}

/** @param sheetId - Newly active worksheet. @returns Its initial selection, independent of another worksheet's viewport. */
export function gridPositionAtSheetStart(sheetId: string): WorkbookGridPosition {
  return { selection: {
    cell: { sheetId, row: 0, column: 0 },
    range: { sheetId, startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 }
  } };
}
