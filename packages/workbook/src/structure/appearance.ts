import { WorkbookError } from "../model/error";
import type { WorkbookAppearance, WorkbookColumnAppearance, WorkbookSheetAppearance } from "../presentation/types";
import { mapWorkbookShiftAddress, mapWorkbookShiftReference, workbookCellShiftSplice } from "./cell-shift";
import { mapWorkbookAxisPosition, mapWorkbookAxisSpan, mapWorkbookRange, workbookAxisLength } from "./map";
import { installWorkbookAxisCopyLayout } from "./copy/appearance";
import { mapWorkbookMovedAxisPosition, mapWorkbookMovedAxisSpan, mapWorkbookMovedReference } from "./move";
import { isWorkbookAxisMove, isWorkbookAxisSplice, isWorkbookCellShift, isWorkbookRangeOrder, mapWorkbookPosition, workbookPositionEdits } from "./positions";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift, WorkbookPositionEdit, WorkbookRangeOrder, WorkbookWorksheetIdentity } from "./types";

/** @param source - Immutable worksheet appearance. @param splice - Proposed structural edit. */
export function assertAxisAppearanceFits(source: WorkbookSheetAppearance | undefined, splice: WorkbookAxisSplice): void {
  if (!source) return;
  const row = splice.axis === "row";
  if (splice.kind === "delete") return;
  const tail = workbookAxisLength(splice.axis) - splice.count;
  const axisOverflows = row ? [...source.rows.keys()].some(index => index >= tail) : source.columns.some(column => column.last >= tail);
  const cellsOverflow = row ? Object.keys(source.cellStyles).some(index => Number(index) >= tail)
    : Object.values(source.cellStyles).some(cells => Object.keys(cells).some(index => Number(index) >= tail));
  if (axisOverflows || cellsOverflow) {
    throw new WorkbookError("resource-limit", "This insertion would push existing formatting outside the worksheet.");
  }
}

/** @param sheet - Source layout, including styled blanks. @param splice - Validated sheet edit.
 * @returns The same styles and row or column metadata at their new positions. */
export function mapWorksheetAppearance(sheet: WorkbookSheetAppearance, splice: WorkbookAxisSplice): WorkbookSheetAppearance {
  const cellStyles: Record<number, Record<number, number>> = {};
  const rows = new Map(sheet.rows);
  let columns = sheet.columns;
  if (splice.axis === "row") {
    rows.clear();
    for (const [index, appearance] of sheet.rows) {
      const row = mapWorkbookAxisPosition(index, splice);
      if (row !== null) rows.set(row, appearance);
    }
    for (const [index, cells] of Object.entries(sheet.cellStyles)) {
      const row = mapWorkbookAxisPosition(Number(index), splice);
      if (row !== null) cellStyles[row] = cells;
    }
  } else {
    columns = sheet.columns.flatMap(appearance =>
      mapWorkbookAxisSpan(appearance, splice).map(span => ({ ...appearance, ...span } satisfies WorkbookColumnAppearance)));
    for (const [row, cells] of Object.entries(sheet.cellStyles)) {
      for (const [index, style] of Object.entries(cells)) {
        const column = mapWorkbookAxisPosition(Number(index), splice);
        if (column !== null) (cellStyles[Number(row)] ??= {})[column] = style;
      }
    }
  }
  const merges = sheet.merges.map(range => mapWorkbookRange(range, splice)).filter(range => range !== null);
  const layout = { ...sheet, rows, columns, cellStyles, merges };
  return splice.copy?.layout ? installWorkbookAxisCopyLayout(layout, splice.copy.layout) : layout;
}

/** @param sheet - Worksheet appearance before the edit. @param order - Permutation of the affected cell segments.
 * @returns Appearance with moved cell styles and stable row and column properties. */
export function mapWorksheetOrderStyles(sheet: WorkbookSheetAppearance, order: WorkbookRangeOrder): WorkbookSheetAppearance {
  const cellStyles: Record<number, Record<number, number>> = {};
  for (const [row, cells] of Object.entries(sheet.cellStyles)) {
    for (const [column, style] of Object.entries(cells)) {
      const next = mapWorkbookPosition({ sheetId: order.sheetId, row: Number(row), column: Number(column) }, order)!;
      (cellStyles[next.row] ??= {})[next.column] = style;
    }
  }
  return { ...sheet, cellStyles };
}

/** @param sheet - Source appearance that includes styled blanks. @param shift - Edit in its current coordinates.
 * @returns Only moved cell styles and reference geometry, with stable row and column measurements. */
export function mapWorksheetShiftStyles(sheet: WorkbookSheetAppearance, shift: WorkbookCellShift): WorkbookSheetAppearance {
  const cellStyles: Record<number, Record<number, number>> = {};
  const splice = workbookCellShiftSplice(shift);
  for (const [row, cells] of Object.entries(sheet.cellStyles)) {
    for (const [column, style] of Object.entries(cells)) {
      const next = mapWorkbookShiftAddress({ sheetId: shift.sheetId, row: Number(row), column: Number(column) }, shift, splice);
      if (next) (cellStyles[next.row] ??= {})[next.column] = style;
      else if (splice.kind === "insert") throw new WorkbookError("resource-limit", "This insertion would push existing formatting outside the worksheet.");
    }
  }
  const merges = sheet.merges.flatMap(range => mapWorkbookShiftReference(range, shift) ?? []);
  return { ...sheet, cellStyles, merges };
}

/** @param sheet - Retained styles and physical metadata at the original coordinates. @param move - Complete changed axes.
 * @returns Appearance with the source styles installed at the destination and old destination styles removed. */
export function mapWorksheetMovedAppearance(sheet: WorkbookSheetAppearance, move: WorkbookAxisMove): WorkbookSheetAppearance {
  const byRow = move.axis === "row";
  const rows = byRow ? new Map([...sheet.rows].flatMap(([index, style]) => {
    const position = mapWorkbookMovedAxisPosition(index, move);
    return position === null ? [] : [[position, style] as const];
  })) : sheet.rows;
  const columns = byRow ? sheet.columns : sheet.columns.flatMap(style => mapWorkbookMovedAxisSpan(style, move).map(span => ({ ...style, ...span })));
  const cellStyles: Record<number, Record<number, number>> = {};
  for (const [row, cells] of Object.entries(sheet.cellStyles)) {
    if (byRow) {
      const next = mapWorkbookMovedAxisPosition(Number(row), move);
      if (next !== null) cellStyles[next] = cells;
    } else {
      for (const [column, style] of Object.entries(cells)) {
        const next = mapWorkbookMovedAxisPosition(Number(column), move);
        if (next !== null) (cellStyles[Number(row)] ??= {})[next] = style;
      }
    }
  }
  const merges = sheet.merges.flatMap(range => mapWorkbookMovedReference(range, move) ?? []);
  return { ...sheet, rows, columns, cellStyles, merges };
}

/** @param sheet - Source geometry and styles. @param edit - Coordinate change applied next.
 * @returns Appearance at the new positions. */
function mapWorksheetPosition(sheet: WorkbookSheetAppearance, edit: WorkbookPositionEdit): WorkbookSheetAppearance {
  if (isWorkbookCellShift(edit)) return mapWorksheetShiftStyles(sheet, edit);
  if (isWorkbookAxisMove(edit)) return mapWorksheetMovedAppearance(sheet, edit);
  return isWorkbookRangeOrder(edit) ? mapWorksheetOrderStyles(sheet, edit) : mapWorksheetAppearance(sheet, edit);
}

/** @param source - Unmodified appearance from the retained source. @param edits - Position log in order.
 * @param directory - Optional live directory including sources inherited by copied worksheets.
 * @returns Display and style basis at the current worksheet coordinates. */
export function projectWorkbookAppearance(
  source: WorkbookAppearance | undefined, edits: readonly WorkbookPositionEdit[], directory?: readonly WorkbookWorksheetIdentity[]
): WorkbookAppearance | undefined {
  if (!source || (!directory && edits.length === 0)) return source;
  const sheets = new Map(source.sheets);
  if (directory) {
    sheets.clear();
    for (const { id, origin } of directory) {
      const original = source.sheets.get(origin?.sheetId ?? id);
      if (!original) continue;
      const copied = origin ? { ...original, merges: original.merges.map(range => ({ ...range, sheetId: id })) } : original;
      const projected = workbookPositionEdits(origin).reduce(mapWorksheetPosition, copied);
      sheets.set(id, projected);
    }
  }
  for (const edit of edits) {
    const sheet = sheets.get(edit.sheetId);
    if (sheet) sheets.set(edit.sheetId, mapWorksheetPosition(sheet, edit));
    else if (isWorkbookAxisSplice(edit) && edit.copy?.layout) sheets.set(edit.sheetId, installWorkbookAxisCopyLayout(undefined, edit.copy.layout));
  }
  return { ...source, sheets };
}
