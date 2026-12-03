import { visibleWorkbookRowRanges, workbookRangesOverlap, workbookTransactionCommandLimit, type WorkbookRange } from "@quirekit/workbook";
import type { WorkbookGridSelection } from "../types";

/** @param selection - Active grid areas. @param area - An existing selected rectangle.
 * @returns Whether the active and supplied rectangles describe the same cells. */
export function isGridActiveArea(selection: Pick<WorkbookGridSelection, "range">, area: WorkbookRange): boolean {
  const { range } = selection;
  return area.sheetId === range.sheetId && area.startRow === range.startRow && area.endRow === range.endRow
    && area.startColumn === range.startColumn && area.endColumn === range.endColumn;
}

/** @param source - Pending edit area. @param existing - Earlier selected area.
 * @returns Pieces that the prior edit area does not cover. */
function uncovered(source: WorkbookRange, existing: WorkbookRange): WorkbookRange[] {
  if (!workbookRangesOverlap(source, existing)) return [source];
  const startRow = Math.max(source.startRow, existing.startRow);
  const endRow = Math.min(source.endRow, existing.endRow);
  return [
    ...(startRow > source.startRow ? [{ ...source, endRow: startRow - 1 }] : []),
    ...(endRow < source.endRow ? [{ ...source, startRow: endRow + 1 }] : []),
    ...(existing.startColumn > source.startColumn ? [{ ...source, startRow, endRow, endColumn: existing.startColumn - 1 }] : []),
    ...(existing.endColumn < source.endColumn ? [{ ...source, startRow, endRow, startColumn: existing.endColumn + 1 }] : [])
  ];
}

/** @param selection - Current logical selection. @param hiddenRows - Effective filter mask at the time of editing.
 * @returns A disjoint batch of targets that only includes selected cells in visible filter rows. */
export function gridSelectionEditAreas(selection: Pick<WorkbookGridSelection, "range" | "ranges">, hiddenRows: readonly number[]): readonly WorkbookRange[] {
  if (!selection.ranges) return visibleWorkbookRowRanges(selection.range, hiddenRows);
  if (selection.ranges.length > workbookTransactionCommandLimit) throw new Error("选中的区域过多，请缩小选区后重试。");
  const unique: WorkbookRange[] = [];
  for (const area of selection.ranges) {
    let parts: readonly WorkbookRange[] = visibleWorkbookRowRanges(area, hiddenRows);
    for (const existing of unique) parts = parts.flatMap(part => uncovered(part, existing));
    if (unique.length + parts.length > workbookTransactionCommandLimit) throw new Error("选中的区域过多，请缩小选区后重试。");
    unique.push(...parts);
  }
  return unique;
}

/** @param selection - Current grid areas. @returns Whether the selected cells can be represented by compacting rows. */
export function canCopyGridSelection(selection: Pick<WorkbookGridSelection, "range" | "ranges">): boolean {
  const { range, ranges } = selection;
  return !ranges || ranges.every(area => area.startColumn === range.startColumn && area.endColumn === range.endColumn);
}
